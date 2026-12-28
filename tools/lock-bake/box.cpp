// Compile as C++17. Run box with a scratch filename for the test geometry.
#define LOCK_BAKE_TEST
#include "trace.cpp"

// A two metre cube, floor at z=0, measured with the actual deck chart.
BVH cube(const char* path,float reflectance,bool open=false){
    std::ofstream file(path,std::ios::binary);
    V rho{reflectance,reflectance,reflectance};
    auto side=[&](V a,V u,V v){
        for(V b:{a+u,a+v}){
            struct {V a,b,c,r;float travel;} tri{a,b,a+u+v,rho,0};
            file.write(reinterpret_cast<const char*>(&tri),sizeof(tri));
        }
    };
    V x{2,0,0},y{0,2,0},z{0,0,2},origin{-1,-1,0};
    side(origin,x,y);
    if(!open)side(origin+z,x,y);
    for(float t:{0.f,1.f}){
        side(origin+x*t,y,z);
        side(origin+y*t,x,z);
    }
    file.close();
    if(!file)throw std::runtime_error("Cannot write test cube");
    return BVH(path,0);
}

void check(const char* name,double actual,double expected){
    std::cout<<name<<" measured "<<actual<<" expected "<<expected<<'\n';
    if(!(std::abs(actual-expected)<.02*expected))throw std::runtime_error(name);
}

int main(int argc,char** argv){
    if(argc!=2)return 2;
    auto shoot=[](const BVH& room,float h,bool up=false,int kind=0){
        Gather g{1593591};
        V power{jobs,jobs,jobs}; // one lumen per worker
        g.emit(room,{kind,{0,0,h},{0,0,up?1.f:-1.f},0,0,power},262144,0);
        return g;
    };
    // Lambert point source above a black square with half-edge 1.
    // Integrate h²/[pi (h²+x²+y²)²] on [-1,1]².
    auto fraction=[](double h){
        double q=1/std::sqrt(1+h*h);
        return 4*q*std::atan(q)/pi;
    };
    const auto black=cube(argv[1],0);
    for(float h:{.5f,1.f,1.5f}){
        Gather g=shoot(black,h);
        double floor=0;
        for(int i=432*W;i<W*H;i++)floor+=lumens(g.data[i]);
        check("deck lm",floor*(20.0/W)*(6.4/168),fraction(h));
    }
    // The first leg of each area panel must appear on the floor and in
    // its direct channel, but never in the grid used by moving objects.
    for(int channel=0;channel<3;channel++){
        Gather g=shoot(black,1,false,4+channel);
        double floor=0;
        for(int i=432*W;i<W*H;i++){
            V direct=g.data[W*H+6*cells+i];
            floor+=direct[channel];
            if(g.data[i].x!=direct[channel]||direct[(channel+1)%3]||direct[(channel+2)%3])
                throw std::runtime_error("Panel channel mismatch");
        }
        for(int i=W*H;i<W*H+6*cells;i++)
            if(peak(g.data[i])!=0)throw std::runtime_error("Panel direct light in grid");
        check("panel lm",floor*(20.0/W)*(6.4/168),fraction(1));
    }
    // Removing the ceiling admits precisely the corresponding escape cone.
    auto gap=shoot(cube(argv[1],0,true),1,true);
    check("escaping lm",gap.escaped,fraction(1));
    check("absorbed lm",gap.absorbed,1-fraction(1));
    // Nine diffuse encounters with a half-reflecting wall halve the
    // remaining power each time, regardless of the order of faces.
    auto grey=shoot(cube(argv[1],.5f),1);
    check("unabsorbed lm",grey.input-grey.absorbed,1./512);
}
