import * as T from "three";
import { room } from "./room";
export async function setup() {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(70, 1, 0.012, 32);
  const world = await room(scene);
  document.getElementById("game").prepend(renderer.domElement);
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    type: T.HalfFloatType,
  });
  const post = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const uniforms = {
    tex: { value: target.texture },
    depth: { value: target.depthTexture },
    inv: { value: camera.projectionMatrixInverse },
    world: { value: camera.matrixWorld },
    time: { value: 0 },
    loss: { value: 0 },
    hurt: { value: 0 },
    blink: { value: 0 },
  };
  post.add(
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        depthTest: false,
        depthWrite: false,
        vertexShader:
          "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: `
 varying vec2 v;
 uniform sampler2D tex,depth;
 uniform mat4 inv,world;
 uniform float time,loss,hurt,blink;
 float rand(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
 void main(){
 vec2 p=v-.5;
 float edge=dot(p,p),noise=rand(gl_FragCoord.xy+fract(time)*40.);
 vec2 uv=v+p*edge*.014*loss;
 vec4 ray=inv*vec4(uv*2.-1.,texture2D(depth,uv).x*2.-1.,1.);
 vec3 eye=world[3].xyz,d=mat3(world)*ray.xyz/ray.w;
 vec3 col=texture2D(tex,uv).rgb;
 float beam=0.;
 for(int i=0;i<16;i++){
 vec3 q=eye+d*(float(i)+noise)/16.;
 vec2 w=q.xy+vec2(.657,.438)*(q.z+3.36)-vec2(.32,1.22);
 vec2 inside=smoothstep(vec2(.0),vec2(.15),min(w,vec2(3.,2.74)-w));
 vec2 grid=abs(fract(w*vec2(1.,1.07)+.5)-.5);
 beam+=inside.x*inside.y*smoothstep(.03,.1,min(grid.x,grid.y));
 }
 col+=vec3(1.,.62,.26)*beam*min(length(d),6.)*.0035;
 float lum=dot(col,vec3(.23,.62,.15));
 col=mix(col,vec3(.56,.67,.61)*lum,.66*loss);
 col.r+=loss*.48*max(0.,col.r-1.3*col.g);
 col=pow(max(col,vec3(0.)),vec3(1.12))*1.35;
 col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);
 col*=1.-smoothstep(.04,.57,edge)*(.63+.24*loss);
 col+=vec3(.58,.06,.01)*hurt*(edge+.1);
 col=mix(col,vec3(.005,.002,.001),smoothstep(1.0-blink,1.15-blink,abs(p.y)*1.9+blink*.2));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 gl_FragColor.rgb+=(noise-.5)*.034;
 }`,
      }),
    ),
  );
  function resize() {
    let w = innerWidth,
      h = innerHeight,
      r = Math.min(devicePixelRatio, 1.6, Math.sqrt(2100000 / (w * h)));
    camera.aspect = w / h;
    camera.fov = w < h ? 86 : 68;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(r);
    renderer.setSize(w, h);
    target.setSize(Math.floor(w * r), Math.floor(h * r));
  }
  addEventListener("resize", resize);
  resize();
  // Forelegs emerge into view as the player notices the transformation
  const legs = [];
  for (let sign of [-1, 1]) {
    const group = new T.Group();
    let path = new T.CatmullRomCurve3([
      new T.Vector3(sign * 0.105, -0.132, -0.122),
      new T.Vector3(sign * 0.085, -0.058, -0.14),
      new T.Vector3(sign * 0.128, -0.026, -0.156),
      new T.Vector3(sign * 0.14, -0.065, -0.2),
    ]);
    let mat = new T.MeshStandardMaterial({ color: 0x392214, roughness: 0.48 });
    group.add(new T.Mesh(new T.TubeGeometry(path, 32, 0.0019, 6, false), mat));
    for (let i = 0; i < 18; i++) {
      let a = path.getPoint(0.19 + i * 0.038);
      let hair = new T.Mesh(new T.ConeGeometry(0.00046, 0.006, 4), mat);
      hair.position.copy(a);
      hair.rotation.z = sign * 0.6;
      group.add(hair);
    }
    camera.add(group);
    legs.push(group);
  }
  scene.add(camera);
  return {
    world,
    camera,
    renderer,
    draw(t, loss, hurt, blink, walk, reduce) {
      legs.forEach((g, i) => {
        g.visible = walk >= 0;
        g.position.y = reduce
          ? -0.016
          : -0.011 +
            0.005 * Math.sin(t * 3 + i * 2) +
            0.011 * walk * Math.sin(t * 13 + i * Math.PI);
        g.position.x =
          (i ? 1 : -1) * (0.005 + Math.max(0, 0.95 - camera.aspect) * -0.11);
      });
      uniforms.time.value = t;
      uniforms.loss.value = loss;
      uniforms.hurt.value = hurt;
      uniforms.blink.value = blink;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(post, ortho);
    },
  };
}
