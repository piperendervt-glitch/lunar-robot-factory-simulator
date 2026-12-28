// Offline forward path tracer. Units: metres, lumens and lux.
// trace geometry sources stage paths-per-thread output
#include "bvh.h"
#include <thread>
#include <string>
#include <iostream>
#include <iomanip>

constexpr float pi=3.14159265f;
constexpr int W=512,H=600, cells=40*16*13, jobs=8;
struct Source { int kind; V p,n; float w,h; V power; };
inline float peak(V v){return std::max(v.x,std::max(v.y,v.z));}
inline float lumens(V v){return dot(v,{.2126f,.7152f,.0722f});}
struct Gather {
    unsigned seed;
    double input=0,absorbed=0,escaped=0;
    std::vector<V> data=std::vector<V>(W*H+6*cells);
    float rand01(){
        seed^=seed<<13; seed^=seed>>17; seed^=seed<<5;
        return (seed>>8)*(1.f/16777216);
    }
    V cone(V n,float c){
        V u=unit(cross(n,std::abs(n.x)<.9f?V{1,0,0}:V{0,1,0}));
        float a=2*pi*rand01();
        return n*c+(u*cosf(a)+cross(n,u)*sinf(a))*sqrtf(1-c*c);
    }
    void surface(V p,V n,V flux,int fixture=-1){
        int i=int((p.x+10)*W/20);
        if(i<0||i>=W)return;
        float z=p.z-2.24f,r=sqrtf(p.y*p.y+z*z);
        int pixel;
        if(std::abs(r-3.881f)<.009f&&p.y*n.y+z*n.z<-3.82f){
            float a=atan2f(-p.y,z);
            int j=int(432*(.5f+a/4.4f));
            if(j<0||j>=432)return;
            pixel=i+j*W;
            flux*=W*432/(20*4.4f*3.881f);
        }else if(std::abs(p.z)<.002f&&n.z>.98f){
            int j=int(168*(.5f+p.y/6.4f));
            if(j<0||j>=168)return;
            pixel=i+(432+j)*W;
            flux*=W*168/(20*6.4f);
        }else return;
        data[pixel]+=flux;
        if(fixture>=0){
            V& direct=data[W*H+6*cells+pixel];
            (fixture==0?direct.x:fixture==1?direct.y:direct.z)+=flux.x;
        }
    }
    // Track-length estimator: sample an unbiased length in each 0.5 m
    // cube. The projected length per volume is the cosine-weighted flux
    // onto the corresponding face per square metre.
    void volume(V p,V d,float t,V power){
        for(float u=.5f*rand01();u<t;u+=.5f){
            V q=(p+d*u+V{10,4,0})*2;
            if(q.x<0||q.x>=40||q.y<0||q.y>=16||q.z<0||q.z>=13)continue;
            int idx=W*H+int(q.x)+40*(int(q.y)+16*int(q.z));
            for(int k=0;k<3;k++)data[idx+cells*(2*k+(d[k]>0))]+=power*(4*std::abs(d[k]));
        }
    }
    void emit(const BVH& room,const Source& s,int count,float fraction){
        if(s.kind>=4)data.resize(W*H*2+6*cells);
        V n=unit(s.n),u=std::abs(n.x)>.99f?V{0,1,0}:V{1,0,0},v=cross(n,u);
        for(int j=0;j<count;j++){
            V p=s.p,d,flux=s.power/(float(count)*jobs);
            if(s.kind==0||s.kind>=4){
                p+=u*((rand01()-.5f)*s.w)+v*((rand01()-.5f)*s.h);
                d=cone(n,sqrtf(rand01()));
            }else if(s.kind==1){
                float c,x;
                do{
                    c=1-rand01()*(1-cosf(s.w));
                    x=std::min(1.f,(c-cosf(s.w))/(cosf(s.w*s.h)-cosf(s.w)));
                }while(rand01()>x*x*(3-2*x));
                d=cone(n,c);
            }else{
                p.y=(2*rand01()-1)*std::min(2.35f,2.43f*fraction);
                p.z=4.54f*rand01();
                if(s.kind==2)d=cone(n,1-rand01()*(1-cosf(.004625f)));
                else{
                    d=cone(n,sqrtf(rand01()));
                    d.z=std::abs(d.z); // reflected from below the horizon
                }
            }
            input+=lumens(flux);
            for(int bounce=0;bounce<9;bounce++){
                V normal,rho;float length=24;
                bool found=room.hit(p,d,length,normal,rho);
                // The renderer supplies direct sunlight and amber downlights.
                // White panels (4..6) directly light the static atlas only.
                // Moving receivers evaluate that first leg at run time.
                bool gather=bounce>0||s.kind==0||s.kind==3;
                if(gather)volume(p,d,length,flux);
                if(!found){escaped+=lumens(flux);break;}
                p+=d*length;
                if(gather)surface(p,normal,flux);
                else if(s.kind>=4)surface(p,normal,flux,s.kind-4);
                V outgoing=flux*rho;
                absorbed+=lumens(flux-outgoing);
                if(peak(outgoing)<peak(s.power)*1e-5f/(count*jobs))break;
                flux=outgoing;
                d=cone(normal,sqrtf(rand01()));
                p+=normal*.0001f;
            }
        }
    }
};
#ifndef LOCK_BAKE_TEST
int main(int argc,char**argv)try{
    if(argc!=6)return 2;
    int stage=std::stoi(argv[3]),samples=std::stoi(argv[4]);
    float f=stage*.25f;
    BVH room(argv[1],f);
    std::cerr<<"Stage "<<stage<<" geometry loaded\n";
    std::ifstream file(argv[2]);
    V sun;float apron;
    file>>sun.x>>sun.y>>sun.z>>apron;
    std::vector<Source> sources;
    Source s;
    while(file>>s.kind>>s.p.x>>s.p.y>>s.p.z>>s.n.x>>s.n.y>>s.n.z>>s.w>>s.h>>s.power.x>>s.power.y>>s.power.z){
        if(s.kind<0||s.kind>6)return 3;
        s.power*=s.kind==1?pi*(2-cosf(s.w)-cosf(s.w*s.h)):pi*s.w*s.h;
        sources.push_back(s);
    }
    if(sources.empty())return 3;
    float area=4.54f*2*std::min(2.35f,2.43f*f);
    if(stage){
        sources.clear();
        sources.push_back({2,{9.812f,0,0},-sun,0,0,V{1,.965f,.913f}*(136000*area*sun.x)});
        sources.push_back({3,{9.812f,0,0},{-1,0,0},0,0,V{1,.965f,.913f}*(136000*area*apron*.5f)});
    }
    float total=0;
    for(auto& a:sources)total+=sqrtf(peak(a.power));
    Gather output[jobs];
    std::thread workers[jobs];
    for(int i=0;i<jobs;i++)workers[i]=std::thread([&,i](){
        auto& o=output[i];
        o.seed=1593591+6346153*i;
        for(auto& a:sources)o.emit(room,a,int(samples*sqrtf(peak(a.power))/total)+1,f);
    });
    double in=0,out=0,abs=0;
    for(int i=0;i<jobs;i++){
        workers[i].join();
        auto& o=output[i];
        in+=o.input;out+=o.escaped;abs+=o.absorbed;
        if(i)for(size_t k=0;k<o.data.size();k++)output[0].data[k]+=o.data[k];
    }
    std::ofstream dst(argv[5],std::ios::binary);
    dst.write(reinterpret_cast<const char*>(output[0].data.data()),output[0].data.size()*sizeof(V));
    std::cout<<std::setprecision(10)<<stage<<" "<<in<<" "<<abs<<" "<<out<<" "<<(in-abs-out)/in<<std::endl;
    return !dst||std::abs(in-abs-out)>.02*in;
}catch(const std::exception& error){
    std::cerr<<error.what()<<std::endl;
    return 1;
}
#endif
