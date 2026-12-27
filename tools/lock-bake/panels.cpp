// Refine the first hit of white panels only. One invocation computes a
// horizontal band of the wall or floor atlas with 19-20 mm texels.
// panels mesh.bin lights.txt start-row end-row band.bin
#define LOCK_BAKE_TEST
#include "trace.cpp"

// Stratified area quadrature at the receiver. Jitter per texel avoids
// repeated bands on long shadows cast parallel to a linear lamp.
static V sample(const BVH& room,const std::vector<Source>& lamps,int x,int y){
    constexpr int width=W*2,wall=432*2,deck=168*2,taps=32;
    V p{20.f*(x+.5f)/width-10,0,.0002f},n{0,0,1};
    if(y<wall){
        float a=4.4f*((y+.5f)/wall-.5f);
        n={0,sinf(a),-cosf(a)};
        // Start just inside the minimum chord, then find the actual
        // face and normal of the folded liner including its axial taper.
        p+=V{0,0,2.24f} - n*3.875f;
        V inward,rho;
        float t=.015f;
        if(p.z<0||!room.hit(p,-n,t,inward,rho)||dot(inward,n)<.98f)return {};
        p-=n*t;
        n=inward;
        p+=n*.0002f;
    }else p.y=6.4f*((y-wall+.5f)/deck-.5f);
    unsigned seed=unsigned(y*width+x+1)*2654435761u;
    auto rand01=[&](){
        seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;
        return (seed>>8)*(1.f/16777216);
    };
    float direct[3]={};
    for(const auto& s:lamps){
        V v=cross(s.n,{1,0,0}),c=s.p-p;
        float incident=-dot(c,s.n);
        if(incident<=0)continue;
        float lux=0;
        // The lamp is 19 times as long as it is wide. Match that
        // aspect with 16 pairs along the strip, stratifying both axes.
        for(int i=0;i<taps;i+=2){
          int side=rand01()<.5f;
          for(int j=0;j<2;j++){
            V d=c+V{s.w*((i+j+rand01())/taps-.5f),0,0}+v*(s.h*((side^j)+rand01()-1)*.5f);
            float receiving=dot(n,d);
            if(receiving<=0)continue;
            float r2=dot(d,d),end=1;
            V normal,rho;
            // d spans the whole segment, so the hit parameter is in (0,1).
            if(!room.hit(p,d,end,normal,rho))lux+=receiving*incident/(r2*r2);
          }
        }
        direct[s.kind-4]+=lux*(s.power.x*s.w*s.h/taps);
    }
    return {direct[0],direct[1],direct[2]};
}

int main(int argc,char** argv)try{
    if(argc!=6)return 2;
    int first=std::stoi(argv[3]),last=std::stoi(argv[4]);
    if(first<0||first>=last||last>H*2)return 2;
    std::ifstream file(argv[2]);
    V sun;float apron;
    file>>sun.x>>sun.y>>sun.z>>apron;
    std::vector<Source> lamps;
    Source s;
    while(file>>s.kind>>s.p.x>>s.p.y>>s.p.z>>s.n.x>>s.n.y>>s.n.z>>s.w>>s.h>>s.power.x>>s.power.y>>s.power.z)
        if(s.kind>=4&&s.kind<=6)lamps.push_back(s);
    if(lamps.size()!=6)return 3;
    BVH room(argv[1],0);
    std::vector<V> band(W*2*(last-first));
    std::thread workers[jobs];
    for(int i=0;i<jobs;i++)workers[i]=std::thread([&,i](){
        for(int y=first+i;y<last;y+=jobs)
            for(int x=0;x<W*2;x++)band[(y-first)*W*2+x]=sample(room,lamps,x,y);
    });
    for(auto& worker:workers)worker.join();
    std::ofstream dst(argv[5],std::ios::binary);
    dst.write(reinterpret_cast<const char*>(band.data()),band.size()*sizeof(V));
    return !dst;
}catch(const std::exception& error){
    std::cerr<<error.what()<<std::endl;
    return 1;
}
