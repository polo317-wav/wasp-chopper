// kleiner Raytracer im Stil der 90er: Spiegelboden, Himmel, Logo als Koerper
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
typedef struct{float x,y,z;}V;
static V v(float x,float y,float z){V r={x,y,z};return r;}
static V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);} static V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}
static V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);} static V had(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);}
static float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static V norm(V a){return mul(a,1/sqrtf(dot(a,a)));}
static V refl(V d,V n){return sub(d,mul(n,2*dot(d,n)));} static float clampf(float x,float a,float b){return x<a?a:x>b?b:x;}
static int MODE,SW,SH; static float *S,*P2; static unsigned char *T; static float ang,ca,sa,LW,LH,PX,LY,HZ=.30f; static V L;
static V SP[3]; static float SR[3]; static int NS; static float spin;
static float smp(float*S,float x,float y){float u=(x/LW+.5f)*SW-.5f,w=(.5f-y/LH)*SH-.5f;u=clampf(u,0,SW-1.001f);w=clampf(w,0,SH-1.001f);int i=u,j=w;float f=u-i,g=w-j;float*p=S+j*SW+i;return ((p[0]*(1-f)+p[1]*f)*(1-g)+(p[SW]*(1-f)+p[SW+1]*f)*g)*PX;}
static float s2(float x,float y){return smp(S,x,y);}
static int part;static float HP=.17f;
static float sdl(V p){float a=s2(p.x,p.y),b=fabsf(p.z)-HZ,c=(a+b+.07f)*.7071f;float m=a>b?a:b;return m>c?m:c;}
static float sdp(V p){float a=smp(P2,p.x,p.y),b=fabsf(p.z)-HP;return a>b?a:b;}
static float sd(V p){float a=sdl(p),b=sdp(p);return a<b?a:b;}
static V toL(V p){return v(ca*p.x-sa*p.z,p.y,sa*p.x+ca*p.z);} static V toW(V p){return v(ca*p.x+sa*p.z,p.y,-sa*p.x+ca*p.z);}
static float logo(V o,V d,V*n,V*lp){V O=toL(sub(o,v(0,LY,0))),D=toL(d);float bx=LW/2,by=LH/2,bz=HZ+.01f,t0=1e-3f,t1=1e9f;
 float o3[3]={O.x,O.y,O.z},d3[3]={D.x,D.y,D.z},b3[3]={bx,by,bz};for(int i=0;i<3;i++){if(fabsf(d3[i])<1e-6f){if(fabsf(o3[i])>b3[i])return -1;continue;}float a=(-b3[i]-o3[i])/d3[i],b=(b3[i]-o3[i])/d3[i];if(a>b){float q=a;a=b;b=q;}if(a>t0)t0=a;if(b<t1)t1=b;}if(t0>=t1)return -1;
 float t=t0;for(int i=0;i<160&&t<t1;i++){V p=add(O,mul(D,t));float e=sd(p);if(e<.002f){float h=.012f;V N=v(sd(v(p.x+h,p.y,p.z))-sd(v(p.x-h,p.y,p.z)),sd(v(p.x,p.y+h,p.z))-sd(v(p.x,p.y-h,p.z)),sd(v(p.x,p.y,p.z+h))-sd(v(p.x,p.y,p.z-h)));*n=norm(toW(N));*lp=p;return t;}t+=e*.8f+.0008f;}return -1;}
static float sph(V o,V d,int i){V q=sub(o,SP[i]);float b=dot(q,d),c=dot(q,q)-SR[i]*SR[i],D=b*b-c;if(D<0)return -1;D=sqrtf(D);float t=-b-D;if(t>1e-3f)return t;return -1;}
static float hash(int a,int b){unsigned h=a*374761393u+b*668265263u;h=(h^(h>>13))*1274126177u;return((h^(h>>16))&65535)/65535.f;}
static V mix(V a,V b,float t){return add(mul(a,1-t),mul(b,t));}
static V sky(V d){float h=clampf(d.y,0,1);
 V c; if(MODE==0){c=h<.12f?mix(v(1.f,.50f,.02f),v(.66f,.07f,.01f),h/.12f):mix(v(.66f,.07f,.01f),v(.012f,0,.01f),clampf((h-.12f)/.22f,0,1));}
 else {c=h<.14f?mix(v(.98f,.86f,.20f),v(.10f,.42f,.80f),h/.14f):mix(v(.10f,.42f,.80f),v(.01f,.02f,.16f),clampf((h-.14f)/.26f,0,1));}
 if(h>.15f){float a=atan2f(d.x,d.z)*95,b=h*150;int i=floorf(a),j=floorf(b);float r=hash(i,j);if(r>.985f){float f=a-i-.5f,g=b-j-.5f;float k=clampf(1-5*(f*f+g*g),0,1)*clampf((h-.15f)*7,0,1);c=add(c,mul(v(1,1,.9f),k*1.5f));}}return c;}
static V trace(V o,V d,int dep);
static float shadow(V p){V n,l;if(logo(p,L,&n,&l)>0)return .35f;for(int i=0;i<NS;i++)if(sph(p,L,i)>0)return .35f;return 1;}
static V trace(V o,V d,int dep){float t=1e9f;int hit=0;V n,lp,nn,ll;float a=logo(o,d,&nn,&ll);if(a>0){t=a;hit=1;n=nn;lp=ll;}
 for(int i=0;i<NS;i++){float b=sph(o,d,i);if(b>0&&b<t){t=b;hit=2+i;}} if(d.y<-1e-4f){float b=-o.y/d.y;if(b>1e-3f&&b<t){t=b;hit=9;}}
 if(!hit)return sky(d); V p=add(o,mul(d,t));
 if(hit==9){float far=clampf((t-7)/38,0,1);V A,B;int k;if(MODE==0){k=((int)floorf(p.x*.9f+1000)+(int)floorf(p.z*.9f+1000))&1;A=v(.98f,.78f,0);B=v(.03f,.03f,.03f);}else{float r=sqrtf(p.x*p.x+p.z*p.z);k=((int)floorf(r*1.25f+.5f))&1;A=v(.93f,.93f,.95f);B=v(.03f,.03f,.05f);}
  V c=mul(k?A:B,.25f+.75f*shadow(add(p,v(0,.002f,0)))); if(dep<2)c=add(mul(c,.80f),mul(trace(add(p,v(0,.003f,0)),refl(d,v(0,1,0)),dep+1),.24f)); return mix(c,sky(v(d.x,.0f,d.z)),far*far);}
 if(hit==1){V base;int plate=sdp(lp)<sdl(lp);int front=fabsf(lp.z)>HZ-.02f;if(plate){V r=refl(d,n);V R=dep<2?trace(add(p,mul(n,.01f)),r,dep+1):sky(r);return add(v(.012f,.012f,.014f),mul(R,.05f));}if(front){int i=clampf((lp.x/LW+.5f)*SW,0,SW-1),j=clampf((.5f-lp.y/LH)*SH,0,SH-1);unsigned char*q=T+3*(j*SW+i);base=v(q[0]/255.f,q[1]/255.f,q[2]/255.f);base=had(base,base);if(MODE==1){float yy=lp.y/LH;float g=yy>-.035f?clampf((.44f-yy)/.475f,0,1):clampf((-.035f-yy)/.36f,0,1);if(yy>-.035f)g*=.56f;V k0=v(.10f,.22f,.62f),k1=v(.80f,.92f,1.f),k2=v(1,1,1),k3=v(.16f,.10f,.03f),k4=v(.95f,.66f,.05f),k5=v(1.f,.97f,.75f);base=g<.40f?mix(k0,k1,g/.40f):g<.54f?mix(k1,k2,(g-.40f)/.14f):g<.60f?mix(k3,k3,0):g<.80f?mix(k3,k4,(g-.60f)/.20f):mix(k4,k5,(g-.80f)/.20f);}}else base=MODE==0?v(.62f,.34f,.02f):v(.55f,.60f,.70f);
  float df=clampf(dot(n,L),0,1);V r=refl(d,n);float sp=powf(clampf(dot(r,L),0,1),28);V R=dep<2?trace(add(p,mul(n,.01f)),r,dep+1):sky(r);float k=MODE==0?(front?.12f:.40f):(front?.10f:.70f);
  V c=mul(base,front?.72f+.42f*df:.38f+.75f*df);c=add(mul(c,1-k),mul(MODE==0&&!front?had(R,v(1,.85f,.45f)):R,k));return add(c,mul(v(1,1,.9f),sp*.8f));}
 int i=hit-2;n=mul(sub(p,SP[i]),1/SR[i]);V r=refl(d,n);float sp=powf(clampf(dot(r,L),0,1),50),df=clampf(dot(n,L),0,1);V R=dep<3?trace(add(p,mul(n,.01f)),r,dep+1):sky(r);
 if(i==0){float w=n.y*cosf(.5f)+n.x*sinf(.5f);float q=asinf(clampf(w,-1,1))*4.2f+spin;int k=((int)floorf(q+100))&1;V b=k?v(.98f,.74f,0):v(.03f,.03f,.03f);V c=mul(b,.3f+.8f*df);c=add(mul(c,.78f),mul(R,.24f));return add(c,mul(v(1,1,1),sp));}
 return add(mul(R,.88f),mul(v(1,1,1),sp));}
int main(int c,char**a){MODE=atoi(a[1]);SW=atoi(a[2]);SH=atoi(a[3]);int W=atoi(a[4]),H=atoi(a[5]);int f0=atoi(a[6]),F=atoi(a[7]);float dist=atof(a[8]),fov=atof(a[9]),ty=atof(a[10]);LW=atof(a[11]);LY=atof(a[12]);int only=c>13?atoi(a[13]):-1;
 S=malloc(SW*SH*4);P2=malloc(SW*SH*4);T=malloc(SW*SH*3);char b[64];sprintf(b,"%s.sdf",MODE?"tr":"ch");FILE*f=fopen(b,"rb");fread(S,4,SW*SH,f);fclose(f);sprintf(b,"%s.plt",MODE?"tr":"ch");f=fopen(b,"rb");fread(P2,4,SW*SH,f);fclose(f);sprintf(b,"%s.rgb",MODE?"tr":"ch");f=fopen(b,"rb");fread(T,3,SW*SH,f);fclose(f);
 PX=LW/SW;LH=LW*SH/SW;L=norm(v(-.55f,.9f,-.75f));unsigned char*I=malloc(W*H*3);float asp=W/(float)H;
 for(int fr=f0;fr<F;fr++){if(only>=0&&fr!=only)continue;float ph=6.2831853f*fr/F;ang=.62f*sinf(ph);ca=cosf(ang);sa=sinf(ang);spin=2.f*fr/F;
  NS=3;float sx=asp>1.4f?1:.62f;SR[0]=.62f;if(asp>1.4f){SR[0]=.8f;SP[0]=v(-4.75f,.8f+.7f*fabsf(sinf(ph)),-1.0f);SR[1]=1.05f;SP[1]=v(5.3f,1.05f,.6f);SR[2]=.42f;SP[2]=v(4.1f,.42f,-1.8f);}else{SR[0]=.62f;SP[0]=v(-2.2f,.62f+.45f*fabsf(sinf(ph)),-4.2f);SR[1]=.62f;SP[1]=v(2.15f,.62f,-4.0f);SR[2]=.26f;SP[2]=v(1.0f,.26f,-4.9f);}
  V E=v(0,1.55f,-dist),D=norm(sub(v(0,ty,0),E)),R=norm(v(D.z,0,-D.x)),U=v(D.y*R.z-D.z*R.y,D.z*R.x-D.x*R.z,D.x*R.y-D.y*R.x);if(U.y<0)U=mul(U,-1);
  #pragma omp parallel for schedule(dynamic,4)
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){V C=v(0,0,0);for(int s=0;s<4;s++){float u=((x+.25f+.5f*(s&1))/W*2-1)*fov*asp,w=(1-(y+.25f+.5f*(s>>1))/H*2)*fov;V d=norm(add(D,add(mul(R,u),mul(U,w))));V q=trace(E,d,0);C=add(C,v(clampf(q.x,0,1),clampf(q.y,0,1),clampf(q.z,0,1)));}
   unsigned char*o=I+3*(y*W+x);o[0]=255*powf(C.x/4,.62f);o[1]=255*powf(C.y/4,.62f);o[2]=255*powf(C.z/4,.62f);}
  sprintf(b,"out/%s_%d_%02d.ppm",MODE?"tr":"ch",W,fr);f=fopen(b,"wb");fprintf(f,"P6\n%d %d\n255\n",W,H);fwrite(I,3,W*H,f);fclose(f);}
 return 0;}
