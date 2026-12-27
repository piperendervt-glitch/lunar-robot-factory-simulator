#pragma once
// Local-space, double-sided triangles for the offline light transport.
#include <algorithm>
#include <cmath>
#include <fstream>
#include <stdexcept>
#include <vector>

struct V {
    float x,y,z;
    float operator[](int i) const { return i==0?x:i==1?y:z; }
    V operator-() const { return {-x,-y,-z}; }
    V operator+(V b) const { return {x+b.x,y+b.y,z+b.z}; }
    V operator-(V b) const { return {x-b.x,y-b.y,z-b.z}; }
    V operator*(V b) const { return {x*b.x,y*b.y,z*b.z}; }
    V operator*(float s) const { return {x*s,y*s,z*s}; }
    V operator/(float s) const { return *this*(1.f/s); }
    V& operator+=(V b) { return *this=*this+b; }
    V& operator-=(V b) { return *this=*this-b; }
    V& operator*=(V b) { return *this=*this*b; }
    V& operator*=(float s) { return *this=*this*s; }
};
inline V operator*(float s,V a) { return a*s; }
inline float dot(V a,V b) { return a.x*b.x+a.y*b.y+a.z*b.z; }
inline V cross(V a,V b) { return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x}; }
inline V unit(V a) { float q=dot(a,a); return q>0?a/std::sqrt(q):V{}; }

struct BVH {
private:
    static constexpr float farAway=1e20f;
    static constexpr int bins=12;
    struct Box {
        V lo{farAway,farAway,farAway},hi{-farAway,-farAway,-farAway};
        void include(V p) {
            lo={std::min(lo.x,p.x),std::min(lo.y,p.y),std::min(lo.z,p.z)};
            hi={std::max(hi.x,p.x),std::max(hi.y,p.y),std::max(hi.z,p.z)};
        }
        float area() const {
            V d=hi-lo;
            return d.x*d.y+d.y*d.z+d.z*d.x;
        }
        float enter(V o,V inv,float limit) const {
            V a=(lo-o)*inv,b=(hi-o)*inv;
            float t=std::max(std::min(a.x,b.x),std::max(std::min(a.y,b.y),std::min(a.z,b.z)));
            float end=std::min(std::max(a.x,b.x),std::min(std::max(a.y,b.y),std::max(a.z,b.z)));
            return t<limit && end>=std::max(0.f,t)?t:farAway;
        }
    };
    struct Bucket {
        Box bounds;
        int n=0;
        void add(const Bucket& b) {
            if(!b.n)return;
            bounds.include(b.bounds.lo); bounds.include(b.bounds.hi);
            n+=b.n;
        }
        float cost() const { return n?bounds.area()*n:0; }
    };
    struct Node { Box bounds; int first,count; };
    struct Face { V a,u,v,rho; };
    struct Item { Box box; V centre; int face; };
    std::vector<Node> tree;
    std::vector<Face> faces;
    // Binned surface-area heuristic. Test all axes as many long, thin
    // runs extend the full length of the room and overlap the ribs.
    void split(int index,Item* src,int n,int depth) {
        Node& node=tree[index];
        Box range;
        for(int i=0;i<n;i++){
            node.bounds.include(src[i].box.lo);
            node.bounds.include(src[i].box.hi);
            range.include(src[i].centre);
        }
        if(n<=4||depth>=60)return;
        int axis=-1;
        float pivot=0,best=node.bounds.area()*(n-1);
        for(int k=0;k<3;k++){
            float width=range.hi[k]-range.lo[k];
            if(width<1e-6f)continue;
            Bucket b[bins],left,right;
            for(int i=0;i<n;i++){
                int j=std::min(bins-1,int((src[i].centre[k]-range.lo[k])*(bins/width)));
                b[j].add({src[i].box,1});
            }
            float costs[bins];
            for(int j=bins-1;j>0;--j) {
                right.add(b[j]);
                costs[j]=right.cost();
            }
            for(int j=1;j<bins;j++) {
                left.add(b[j-1]);
                float cost=left.cost()+costs[j];
                if(cost<best){
                    best=cost; axis=k;
                    pivot=range.lo[k]+width*(float(j)/bins);
                }
            }
        }
        if(axis<0)return;
        int m=int(std::partition(src,src+n,[&](const Item& a){return a.centre[axis]<pivot;})-src);
        if(!m||m==n)return;
        int child=int(tree.size()),start=node.first;
        node.first=child; node.count=0;
        tree.push_back({{},start,m});
        tree.push_back({{},start+m,n-m});
        split(child,src,m,depth+1);
        split(child+1,src+m,n-m,depth+1);
    }
    static float reciprocal(float v) {
        return std::abs(v)<1e-20f?std::copysign(farAway,v):1.f/v;
    }
public:
    BVH(const char* file,float fraction) {
        struct Record { V a,b,c,rho; float travel; };
        static_assert(sizeof(Record)==13*sizeof(float));
        std::ifstream in(file,std::ios::binary|std::ios::ate);
        auto bytes=std::streamoff(in.tellg());
        if(bytes<=0||bytes%sizeof(Record))throw std::runtime_error("Invalid lock triangle file");
        std::vector<Record> data(bytes/sizeof(Record));
        in.seekg(0);
        if(!in.read(reinterpret_cast<char*>(data.data()),bytes))throw std::runtime_error("Truncated lock geometry");
        std::vector<Item> items;
        items.reserve(data.size());
        for(auto& t:data){
            float dy=t.travel*std::clamp(fraction,0.f,1.f);
            t.a.y+=dy; t.b.y+=dy; t.c.y+=dy;
            V normal=cross(t.b-t.a,t.c-t.a);
            if(dot(normal,normal)<1e-22f)continue;
            Box b;
            b.include(t.a); b.include(t.b); b.include(t.c);
            // Guard shared edges and flat boxes at grazing incidence.
            constexpr V epsilon{2e-6f,2e-6f,2e-6f};
            b.lo-=epsilon; b.hi+=epsilon;
            items.push_back({b,(b.lo+b.hi)*.5f,int(&t-data.data())});
        }
        if(items.empty())throw std::runtime_error("Empty lock geometry");
        tree.reserve(items.size()*2);
        tree.push_back({{},0,int(items.size())});
        split(0,items.data(),int(items.size()),0);
        faces.reserve(items.size());
        for(auto& q:items){
            auto& t=data[q.face];
            faces.push_back({t.a,t.b-t.a,t.c-t.a,t.rho});
        }
    }
    // The distance argument is an exclusive upper bound. Only calculate
    // the oriented normal and fetch albedo for the nearest intersection.
    bool hit(V origin,V direction,float& distance,V& normal,V& rho) const {
        V inv{reciprocal(direction.x),reciprocal(direction.y),reciprocal(direction.z)};
        struct Visit { int index; float nearT; };
        Visit stack[64];
        int top=0,index=0;
        const Face* winner=nullptr;
        for(;;){
            const Node& n=tree[index];
            if(!n.count){
                int a=n.first,b=a+1;
                float ta=tree[a].bounds.enter(origin,inv,distance);
                float tb=tree[b].bounds.enter(origin,inv,distance);
                if(tb<ta){std::swap(ta,tb);std::swap(a,b);}
                if(tb<farAway)stack[top++]={b,tb};
                if(ta<farAway){index=a;continue;}
            }else for(int i=n.first;i<n.first+n.count;i++){
                const Face& f=faces[i];
                V p=cross(direction,f.v),s=origin-f.a;
                float det=dot(f.u,p);
                if(std::abs(det)<1e-16f)continue;
                float r=1.f/det,u=dot(s,p)*r;
                if(u<0||u>1)continue;
                V q=cross(s,f.u);
                float v=dot(direction,q)*r;
                if(v<0||u+v>1)continue;
                float t=dot(f.v,q)*r;
                if(t>1e-5f&&t<distance){distance=t;winner=&f;}
            }
            while(top&&stack[top-1].nearT>=distance)--top;
            if(!top)break;
            index=stack[--top].index;
        }
        if(!winner)return false;
        rho=winner->rho;
        normal=unit(cross(winner->u,winner->v));
        if(dot(normal,direction)>0)normal=-normal;
        return true;
    }
};
