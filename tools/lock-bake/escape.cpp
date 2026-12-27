// Visibility of each probe's near field, at the packed mesh vertices.
// escape room0.bin escape.bin   (C++17)
#include "bvh.h"
#include <thread>
#include <iostream>

int main(int argc,char**argv){
 if(argc!=3)return 2;
 BVH room(argv[1],0);
 struct Record{V p[3],rho;float dy;};
 std::ifstream in(argv[1],std::ios::binary);
 Record r;
 std::vector<Record> faces;
 while(in.read(reinterpret_cast<char*>(&r),sizeof(r)))faces.push_back(r);
 constexpr int count=32,jobs=8;
 V directions[count];
 for(int i=0;i<count;i++){
  float z=sqrtf((i+.5f)/count),a=i*2.39996323f,r=sqrtf(1-z*z);
  directions[i]={r*cosf(a),r*sinf(a),z};
 }
 std::vector<unsigned char> data(3*faces.size(),255);
 std::thread tasks[jobs];
 for(int i=0;i<jobs;i++)tasks[i]=std::thread([&,i](){
  for(size_t j=i;j<faces.size();j+=jobs){
   const V* p=faces[j].p;
   V n=unit(cross(p[1]-p[0],p[2]-p[0]));
   V x=unit(cross(n,std::abs(n.z)<.9f?V{0,0,1}:V{1,0,0})),y=cross(n,x);
   // The 0.5 m probe cell already includes distant occlusion.
   // Account only for the remaining path to its centre, allowing a
   // diffuse return from obstructing surfaces within that radius.
   for(int k=0;k<3;k++){
    V a=p[k]*.94f+(p[(k+1)%3]+p[(k+2)%3])*.03f+n*.0005f;
    if(a.z<0||a.z>6.2f||std::abs(a.y)>3.94f||std::abs(a.x)>9.68f)continue;
    float pass=0;
    for(V u:directions){
     float t=.433013f;
     V norm,rho;
     bool hit=room.hit(a,x*u.x+y*u.y+n*u.z,t,norm,rho);
     pass+=hit?dot(rho,{.2126f,.7152f,.0722f}):1;
    }
    data[3*j+k]=static_cast<unsigned char>(pass*255/count+.5f);
   }
  }
 });
 for(auto& w:tasks)w.join();
 std::ofstream out(argv[2],std::ios::binary);
 out.write(reinterpret_cast<const char*>(data.data()),data.size());
 std::cout<<data.size()<<" vertices\n";
 return out?0:1;
}