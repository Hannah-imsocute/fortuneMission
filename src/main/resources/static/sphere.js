'use strict';

const fateSphere = (() => {
  const canvas = document.querySelector('#sphere');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 680px)');
  const intro = document.querySelector('.intro');
  const input = document.querySelector('#input');
  const result = document.querySelector('#result');
  const keys = ['목', '화', '토', '금', '수'];
  const weights = [0, 0, 0, 0, 1];
  const targetWeights = [...weights];
  let active = false;
  let visible = true;
  let pending = false;
  let signal = 0;
  let pulse = 0;
  let frame = 0;
  const pointer = [0, 0];
  const tilt = [0, 0];

  const vertex = `#version 300 es
    const vec2 corners[3] = vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3));
    void main() { gl_Position = vec4(corners[gl_VertexID],0,1); }
  `;

  const surface = `#version 300 es
    precision highp float;
    uniform vec2 resolution, center, tilt;
    uniform float radius, time, signal, dissolve, pulse, reveal;
    uniform float weights[5];
    out vec4 color;

    mat2 rotate(float a) { float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
    float hash(vec3 p) {
      p=fract(p*0.3183099+vec3(.1,.23,.37));
      p*=17.;
      return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
    }
    float noise(vec3 p) {
      vec3 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                     mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                     mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
    }
    float labyrinth(vec3 p) {
      vec3 q = p*10.5 + 2.8*sin(p.zxy*5.4 + sin(p.yzx*4.8+time*.11));
      q += .8*sin(q.yzx*.55+time*.15+signal*.35);
      return sin(q.x)*cos(q.y)+sin(q.y)*cos(q.z)+sin(q.z)*cos(q.x);
    }
    void material(vec3 p, out float field, out vec3 ink) {
      float m = noise(p*3.15+vec3(7.32,6.4,1.2));
      float selector = clamp((m-.16)/.68,0.,.999);
      float boundary = 0.;
      float masks[5];
      for(int i=0;i<5;i++){
        float next = boundary+weights[i];
        masks[i]=(smoothstep(boundary-.035,boundary+.035,selector)
                 -smoothstep(next-.035,next+.035,selector))*step(.0001,weights[i]);
        boundary=next;
      }
      vec3 q=p*12. + sin(p.yzx*6.)*1.7;
      float wood=sin(q.x+2.5*sin(q.y+sin(q.z))) *
        cos(q.z*.52+sin(q.y*.7))+.40*sin(q.y*2.9);
      float fire=sin(q.y*2.2+4.*noise(p*7.+vec3(0,-time*.87,0))+time*1.4)
        +.38*cos(q.x*2.1+q.z);
      float earth=sin(p.y*31.+2.7*noise(p*6.)+.9*sin(p.x*10.));
      vec3 crystal=abs(fract(vec3(p.x+p.y,p.y+p.z,p.x-p.z)*8.)-.5);
      float metal=(min(crystal.x,min(crystal.y,crystal.z))-.09)*7.;
      float water=labyrinth(p);
      float total=max(.001,masks[0]+masks[1]+masks[2]+masks[3]+masks[4]);
      field=(wood*masks[0]+fire*masks[1]+earth*masks[2]+metal*masks[3]+water*masks[4])/total;
      ink=(vec3(.42,1.,.55)*masks[0]+vec3(1.,.31,.27)*masks[1]
        +vec3(1.,.74,.28)*masks[2]+vec3(.82,.89,1.)*masks[3]
        +vec3(.42,.91,1.)*masks[4])/total;
    }
    void main() {
      vec2 uv = (gl_FragCoord.xy-center)/radius;
      float r=length(uv);
      if(r>2.45) discard;
      float halo=exp(-max(0.,r-1.)*7.)*.12*reveal;
      float wave=exp(-pow((r-(1.+(1.-pulse)*.92))*28.,2.))*pulse*.43;
      vec3 glow=vec3(.22,.71,.79)*(halo+wave);
      // Perspective ray from the camera to the spherical surface.
      vec3 ray=normalize(vec3(uv*.393,-1.));
      vec3 camera=vec3(0,0,2.75);
      float size=1.+sin(time*1.2)*.017+sin(atan(uv.y,uv.x)*5.+time*.72)*(.012+signal*.002);
      float b=dot(camera,ray);
      float h=b*b-dot(camera,camera)+size*size;
      if(h<=0.) { color=vec4(glow,halo+wave); return; }
      vec3 p=normalize(camera+ray*(-b-sqrt(h)));
      mat2 spin=rotate(time*(.14+signal*.006)+tilt.x*.42);
      mat2 pitch=rotate(-.27+tilt.y*.31);
      vec3 samplePoint=p;
      samplePoint.yz=pitch*samplePoint.yz;
      samplePoint.xz=spin*samplePoint.xz;
      float field;
      vec3 ink;
      material(samplePoint,field,ink);
      float band=1.-smoothstep(.12,.59,abs(field));
      float threads=pow(max(0.,.5+.5*cos(field*23.)),10.)*(1.-band);
      float ridge=smoothstep(.10,.68,band);
      vec3 normal=normalize(p+vec3(-dFdx(ridge),-dFdy(ridge),0.)*radius*.009);
      vec3 light=normalize(vec3(-.49+tilt.x*.35,.65+tilt.y*.28,.68));
      float diffuse=max(0.,dot(normal,light));
      float spec=pow(max(0.,dot(normal,normalize(light-ray))),38.);
      float rim=pow(1.-max(0.,dot(p,-ray)),3.);
      vec3 dark=vec3(.014,.033,.042)+ink*(.038*diffuse+.108*rim);
      vec3 lit=ink*(.82*diffuse+.20+.29*rim);
      vec3 surface=mix(dark,lit,ridge*.91)+ink*(threads*.15+spec*.35);
      surface+=ink*exp(-pow((samplePoint.y-(1.-2.*pulse))*19.,2.))*pulse*.35;
      float formation=smoothstep(0.,.17,reveal-(samplePoint.y*.23+.23)-noise(samplePoint*7.)*.22);
      float breakup=smoothstep(dissolve*.99-.13,dissolve*.99+.08,noise(samplePoint*35.));
      float alpha=formation*mix(1.,breakup,dissolve)*smoothstep(0.,.055,h);
      alpha*=1.-.82*dissolve;
      color=vec4(surface*alpha+glow*(1.-alpha),alpha+halo*(1.-alpha));
    }
  `;

  const particleVertex = `#version 300 es
    precision highp float;
    uniform vec2 resolution, center, tilt;
    uniform float radius, time, signal, dissolve, pulse, reveal;
    out float brightness;
    out float depth;
    float random(float n) { return fract(sin(n*91.3458)*47453.5453); }
    void main() {
      float id=float(gl_VertexID)+1.;
      float z=random(id)*2.-1.;
      float phi=random(id+821.)*6.283185;
      bool dust=mod(id,7.)<1.;
      float spread=dust?1.18+random(id+17.)*.85:1.+dissolve*(.12+random(id+18.)*.87);
      float angle=phi+time*(dust?.15:.27)+dissolve*time*.24*z+tilt.x*.23;
      float ring=sqrt(1.-z*z);
      vec3 p=vec3(cos(angle)*ring,z,sin(angle)*ring)*spread;
      p.y+=sin(angle*3.+time*.7)*.10*dissolve;
      float perspective=2.55/(2.75-p.z);
      vec2 pixel=center+p.xy*radius*perspective;
      gl_Position=vec4(pixel/resolution*2.-1.,0,1);
      gl_PointSize=clamp(radius*.0105,1.1,3.7)*(.65+random(id+98.)*.58)*perspective;
      depth=smoothstep(-.9,.8,p.z);
      float hiddenBySurface=step(1.09,length(p.xy*perspective))+step(.0,p.z);
      brightness=reveal*(dust?.16+signal*.022:.66*dissolve)*(.35+.65*depth)
        *mix(min(hiddenBySurface,1.),1.,dissolve)*(.73+.27*sin(phi+time*1.6));
    }
  `;

  const particleFragment = `#version 300 es
    precision mediump float;
    in float brightness;
    in float depth;
    out vec4 color;
    void main() {
      float dotShape=1.-smoothstep(.05,.5,length(gl_PointCoord-.5));
      float a=brightness*dotShape;
      color=vec4(mix(vec3(.18,.59,.65),vec3(.7,1.,1.),depth)*a,a);
    }
  `;

  const ease = (value, target, amount) => value + (target - value) * amount;

  function measure() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const hero = intro.getBoundingClientRect();
    const form = input.getBoundingClientRect();
    const output = result.getBoundingClientRect();
    const progress = Math.max(0, Math.min(1, -hero.top / hero.height));
    const inResult = output.top < height * .65 && output.bottom > 0;
    const section = inResult ? 'result' : form.top < height * .55 ? 'input' : 'hero';
    document.body.dataset.scene = section;
    const mobile = narrow.matches;
    const base = Math.min(width * (mobile ? .32 : .184), height * (mobile ? .205 : .275));
    const resultProgress = Math.max(0, Math.min(1, -output.top / Math.max(1, output.height - height)));
    const heroY = Math.max(0, hero.top) + hero.height * .49;
    let x = ease(width * (mobile ? .52 : .54), width * (mobile ? .84 : .74), progress);
    let y = height - ease(heroY, height * (mobile ? .19 : .48), progress);
    let r = base * ease(1, mobile ? .48 : 1.19, progress);
    if (inResult) {
      x = width * (mobile ? .83 : .82);
      y = height * (mobile ? .85 + resultProgress * .025 : .57 - resultProgress * .23);
      r = base * (mobile ? .40 - resultProgress * .20 : .86 - resultProgress * .24);
    }
    if (active && !motion.matches) r *= mobile ? 1.22 : 1.08;
    const opacity = mobile && inResult ? 1 - resultProgress * .66 : 1;
    return { width, height, x, y, r, opacity };
  }


  function setup() {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false });
    if (!gl) throw new Error('WebGL 2 unavailable');

    function program(vertexSource, fragmentSource) {
      const shaderProgram = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
        gl.attachShader(shaderProgram, shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(shaderProgram);
      if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(shaderProgram));
      const uniforms = Object.fromEntries(
        ['resolution', 'center', 'tilt', 'radius', 'time', 'signal', 'dissolve', 'pulse', 'reveal', 'weights[0]']
          .map((name) => [name, gl.getUniformLocation(shaderProgram, name)])
      );
      return { shaderProgram, uniforms };
    }

    const globe = program(vertex, surface);
    const particles = program(particleVertex, particleFragment);
    gl.bindVertexArray(gl.createVertexArray());
    let previous = 0;
    let elapsed = 0;
    let formationTime = 0;
    let scatter = 0;
    let influence = 0;
    let view;

    function draw(now) {
      frame = 0;
      if (!visible || document.hidden) return;
      const delta = previous ? Math.min((now - previous) / 1000, .12) : .016;
      previous = now;
      const reduced = motion.matches;
      if (!reduced) {
        elapsed += delta;
        formationTime += delta;
      }
      const amount = reduced ? 1 : 1 - Math.exp(-delta * 5);
      const layout = measure();
      canvas.style.opacity = layout.opacity;
      const ratio = Math.min(devicePixelRatio || 1, narrow.matches ? 1 : 1.35, 1650 / layout.width);
      const target = {
        width: Math.round(layout.width * ratio), height: Math.round(layout.height * ratio),
        x: layout.x * ratio, y: layout.y * ratio, r: layout.r * ratio,
      };
      view ??= target;
      for (const key of ['x', 'y', 'r']) view[key] = ease(view[key], target[key], amount);
      scatter = ease(scatter, pending && !reduced ? 1 : 0, amount);
      influence = ease(influence, signal, amount);
      tilt[0] = ease(tilt[0], reduced ? 0 : pointer[0], amount);
      tilt[1] = ease(tilt[1], reduced ? 0 : pointer[1], amount);
      weights.forEach((weight, index) => { weights[index] = ease(weight, targetWeights[index], amount); });
      pulse = reduced ? 0 : Math.max(0, pulse - delta * .9);

      if (canvas.width !== target.width || canvas.height !== target.height) {
        canvas.width = target.width;
        canvas.height = target.height;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const extent = Math.ceil(view.r * 2.5);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(Math.floor(view.x - extent), Math.floor(view.y - extent), extent * 2, extent * 2);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const { shaderProgram, uniforms: u } of [globe, particles]) {
        gl.useProgram(shaderProgram);
        gl.uniform2f(u.resolution, canvas.width, canvas.height);
        gl.uniform2f(u.center, view.x, view.y);
        gl.uniform2f(u.tilt, ...tilt);
        gl.uniform1f(u.radius, Math.max(1, view.r));
        gl.uniform1f(u.time, elapsed);
        gl.uniform1f(u.signal, influence);
        gl.uniform1f(u.dissolve, scatter);
        gl.uniform1f(u.pulse, pulse);
        gl.uniform1f(u.reveal, reduced ? 1 : Math.min(1, formationTime / .95));
        gl.uniform1fv(u['weights[0]'], weights);
        if (shaderProgram === globe.shaderProgram) gl.drawArrays(gl.TRIANGLES, 0, 3);
        else if (!reduced) gl.drawArrays(gl.POINTS, 0, narrow.matches ? 1000 : 3200);
      }
      if (!reduced) requestDraw();
    }

    function requestDraw() {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
    }

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) requestDraw();
    }).observe(canvas);
    for (const [target, event] of [[window, 'resize'], [window, 'scroll'], [document, 'visibilitychange'], [motion, 'change']]) {
      target.addEventListener(event, requestDraw, { passive: true });
    }
    canvas.addEventListener('webglcontextlost', () => {
      visible = false;
      document.body.classList.add('no-graphics');
      redraw = setupFallback();
    });
    requestDraw();
    return requestDraw;
  }

  function setupFallback() {
    const holder = document.querySelector('.sphere-fallback');
    const texture = document.createElement('canvas');
    const size = 216;
    texture.width = texture.height = size;
    const context = texture.getContext('2d');
    if (!context) return () => {};
    holder.replaceChildren(texture);
    holder.classList.add('has-texture');
    const bitmap = context.createImageData(size, size);
    const palette = [[106, 234, 145], [255, 83, 83], [228, 183, 88], [215, 229, 242], [128, 229, 236]];
    const field = (x, y, z) => {
      const a = 11*x + 2.6*Math.sin(5*z + Math.sin(5*y));
      const b = 11*y + 2.6*Math.sin(5*x + Math.sin(5*z));
      const c = 11*z + 2.6*Math.sin(5*y + Math.sin(5*x));
      return Math.sin(a)*Math.cos(b) + Math.sin(b)*Math.cos(c) + Math.sin(c)*Math.cos(a);
    };
    let lastKey = '';
    let scheduled = 0;
    function paint() {
      scheduled = 0;
      const { height, x, y, r, opacity } = measure();
      holder.style.left = `${x}px`;
      holder.style.top = `${height - y}px`;
      holder.style.width = `${r * 2.7}px`;
      holder.style.opacity = pending ? opacity * .35 : opacity;
      const key = targetWeights.join(',') + ':' + signal;
      if (key === lastKey) return;
      lastKey = key;
      const shift = signal * .045;
      for (let row = 0; row < size; row += 1) {
        for (let col = 0; col < size; col += 1) {
          const px = (col / size - .5) * 2.7;
          const py = (.5 - row / size) * 2.7;
          const radius = Math.hypot(px, py);
          const pz = Math.sqrt(Math.max(0, 1 - radius * radius));
          let selector = Math.max(0, Math.min(.999, .5 + .23 * Math.sin(px*4+py*3+pz) + .22*Math.sin(py*6-pz*2)));
          const index = targetWeights.findIndex((weight) => (selector -= weight) < 0);
          const tint = palette[index < 0 ? 4 : index];
          const light = Math.max(0, -.38*px+.66*py+.65*pz);
          const value = field(px+shift, py, pz);
          const vein = Math.max(0, 1 - Math.abs(value) * 2.3);
          const contour = Math.pow(.5+.5*Math.cos(value*22), 12)*.13;
          const rim = Math.pow(1-pz, 3)*.29;
          const pixel = (row * size + col) * 4;
          const shade = .055 + light*.10 + rim + vein*(.14+.84*light) + contour;
          const halo = Math.exp(-(radius-1)*13)*.18;
          for (let channel = 0; channel < 3; channel += 1) {
            bitmap.data[pixel+channel] = tint[channel] * (radius < 1 ? shade : .62);
          }
          bitmap.data[pixel+3] = 255 * (radius < 1 ? Math.min(1, (1-radius)*100) : halo);
        }
      }
      context.putImageData(bitmap, 0, 0);
    }
    function requestPaint() {
      if (!scheduled) scheduled = requestAnimationFrame(paint);
    }
    window.addEventListener('resize', requestPaint, { passive: true });
    window.addEventListener('scroll', requestPaint, { passive: true });
    requestPaint();
    return requestPaint;
  }

  let redraw = () => {};
  try {
    redraw = setup();
  } catch (error) {
    document.body.classList.add('no-graphics');
    console.info('구체 대체 그래픽을 사용합니다.', error.message);
    redraw = setupFallback();
  }

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || motion.matches) return;
    pointer[0] = event.clientX / innerWidth * 2 - 1;
    pointer[1] = 1 - event.clientY / innerHeight * 2;
  }, { passive: true });

  const start = document.querySelector('.start');
  start.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || motion.matches) return;
    const rect = start.getBoundingClientRect();
    start.style.transform = `translate(${(event.clientX - rect.left - rect.width / 2) * .28}px, ${(event.clientY - rect.top - rect.height / 2) * .28}px)`;
  });
  start.addEventListener('pointerleave', () => { start.style.transform = ''; });

  return {
    approach() { active = true; redraw(); },
    input() { signal = (signal + 1) % 8; redraw(); },
    loading(value) { pending = value; redraw(); },
    result(elements) {
      const counts = keys.map((key) => Math.max(0, Number(elements[key]) || 0));
      const total = counts.reduce((sum, count) => sum + count, 0);
      const distribution = total ? counts.map((count) => count / total) : [0, 0, 0, 0, 1];
      targetWeights.splice(0, 5, ...distribution);
      pulse = 1;
      redraw();
    },
    mission() { pulse = 1; redraw(); },
  };
})();
