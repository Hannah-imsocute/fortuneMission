'use strict';

const fateSphere = (() => {
  const canvas = document.querySelector('#sphere');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 680px)');
  const intro = document.querySelector('.intro');
  const input = document.querySelector('#input');
  const result = document.querySelector('#result');
  const stage = document.querySelector('#dna-stage');
  const control = document.querySelector('#sphere-control');
  const evolutionDisplay = document.querySelector('#evolution');
  const wave = document.querySelector('.completion-wave');
  const keys = ['목', '화', '토', '금', '수'];
  const weights = [0, 0, 0, 0, 1];
  const targetWeights = [...weights];
  let distribution = [...weights];
  let seed = 0;
  let level = 0;
  let completion = 0;
  let zoom = 1;
  let yaw = 0;
  let pitch = 0;
  let drag;
  let lastScene;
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
    uniform vec2 resolution, center, tilt, orientation;
    uniform float radius, time, signal, dissolve, pulse, reveal, dna, energy, completion, spinAngle;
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
      float m = noise(p*3.15+vec3(7.32,6.4,1.2)+dna*5.);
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
      ink=(vec3(.42,1.,.55)*masks[0]+mix(vec3(1.,.18,.12),vec3(1.,.57,.13),.5+.5*sin(fire*2.))*masks[1]
        +vec3(1.,.74,.28)*masks[2]+vec3(.82,.89,1.)*masks[3]
        +mix(vec3(.14,.43,.87),vec3(.42,.91,1.),.75+.25*sin(water))*masks[4])/total;
    }
    void main() {
      vec2 uv = (gl_FragCoord.xy-center)/radius;
      float r=length(uv);
      if(r>2.45) discard;
      float halo=exp(-max(0.,r-1.)*7.)*.12*reveal;
      float wave=exp(-pow((r-(1.+(1.-pulse)*.92))*28.,2.))*pulse*.43;
      vec3 tint=weights[0]*vec3(.25,.92,.51)+weights[1]*vec3(1.,.28,.12)
        +weights[2]*vec3(.96,.67,.26)+weights[3]*vec3(.76,.88,1.)+weights[4]*vec3(.22,.71,.79);
      vec2 orbit=rotate(.45)*uv;
      float orbitDistance=length(vec2(orbit.x,orbit.y*2.5));
      float orbitLight=exp(-pow((orbitDistance-1.27)*65.,2.))*smoothstep(1.,2.,energy);
      float shock=exp(-pow((r-mix(2.42,.86,completion))*36.,2.))*completion;
      vec3 glow=tint*(halo+wave+shock*.4+orbitLight*.26);
      // Perspective ray from the camera to the spherical surface.
      vec3 ray=normalize(vec3(uv*.393,-1.));
      vec3 camera=vec3(0,0,2.75);
      float angle=atan(uv.y,uv.x);
      float size=1.+sin(time*1.2)*.008+sin(angle*5.+time*.72)*(.012+signal*.001);
      size+=weights[0]*sin(angle*7.+dna*6.)*.024
        +weights[1]*sin(angle*11.-time*3.+dna*4.)*.031
        +weights[2]*sin(angle*3.+dna*5.)*.030
        +weights[3]*(abs(sin(angle*4.+dna))-.5)*.062
        +weights[4]*sin(angle*4.+time*.8)*.018;
      float b=dot(camera,ray);
      float h=b*b-dot(camera,camera)+size*size;
      if(h<=0.) { color=vec4(glow,halo+wave+shock*.35+orbitLight*.26); return; }
      vec3 p=normalize(camera+ray*(-b-sqrt(h)));
      mat2 spin=rotate(spinAngle+orientation.x);
      mat2 pitch=rotate(-.27+orientation.y);
      vec3 samplePoint=p;
      samplePoint.yz=pitch*samplePoint.yz;
      samplePoint.xz=spin*samplePoint.xz;
      float field;
      vec3 ink;
      material(samplePoint*(1.+dna*.48)+dna*vec3(2.3,3.8,1.4),field,ink);
      float band=1.-smoothstep(.12,.59,abs(field));
      float threads=pow(max(0.,.5+.5*cos(field*23.)),10.)*(1.-band);
      float ridge=smoothstep(.10,.68,band);
      vec3 normal=normalize(p+vec3(-dFdx(ridge),-dFdy(ridge),0.)*radius*.009);
      vec3 light=normalize(vec3(-.49+tilt.x*.35,.65+tilt.y*.28,.68));
      float diffuse=max(0.,dot(normal,light));
      float spec=pow(max(0.,dot(normal,normalize(light-ray))),mix(30.,74.,weights[3]));
      float rim=pow(1.-max(0.,dot(p,-ray)),3.);
      vec3 dark=vec3(.014,.033,.042)+ink*(.038*diffuse+.108*rim);
      vec3 lit=ink*(.82*diffuse+.20+.29*rim);
      vec3 surface=mix(dark,lit,ridge*.91)+ink*(threads*.15+spec*.35);
      surface+=ink*(.062*energy*(ridge+rim)+smoothstep(.2,1.,energy)*max(0.,1.-length(uv))*.14);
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
    uniform vec2 resolution, center, tilt, orientation;
    uniform float radius, time, signal, dissolve, pulse, reveal, dna, energy, completion, spinAngle;
    out float brightness;
    out float depth;
    uniform float weights[5];
    float random(float n) { return fract(sin(n*91.3458)*47453.5453); }
    void main() {
      float id=float(gl_VertexID)+1.+dna*2048.;
      float z=random(id)*2.-1.;
      float phi=random(id+821.)*6.283185;
      bool dust=mod(float(gl_VertexID),7.)<1.;
      float spread=dust?1.18+random(id+17.)*.85:1.+dissolve*(.12+random(id+18.)*.87);
      spread+=smoothstep(1.,3.,energy)*random(id+91.)*.45;
      spread+=sin(pulse*3.14159)*.45;
      float angle=phi+spinAngle*(dust?1.1:1.9)+dissolve*time*.24*z+orientation.x*.45;
      angle+=weights[1]*sin(time*2.1+id)*.17+weights[4]*sin(time*.9+z*5.)*.21;
      float ring=sqrt(1.-z*z);
      vec3 p=vec3(cos(angle)*ring,z,sin(angle)*ring)*spread;
      p.y+=sin(angle*3.+time*.7)*.10*dissolve;
      p.y=mix(p.y,p.y*.31,smoothstep(1.5,3.,energy)*step(.57,random(id+70.)));
      float perspective=2.55/(2.75-p.z);
      vec2 pixel=center+p.xy*radius*perspective;
      gl_Position=vec4(pixel/resolution*2.-1.,0,1);
      gl_PointSize=clamp(radius*.0105,1.1,3.7)*(.65+random(id+98.)*.58)*perspective;
      depth=smoothstep(-.9,.8,p.z);
      float hiddenBySurface=step(1.09,length(p.xy*perspective))+step(.0,p.z);
      brightness=reveal*(dust?.11+signal*.012+energy*.055:.66*dissolve+energy*.065)*(.35+.65*depth)
        *mix(min(hiddenBySurface,1.),1.,dissolve)*(.73+.27*sin(phi+time*1.6));
    }
  `;

  const particleFragment = `#version 300 es
    precision highp float;
    in float brightness;
    in float depth;
    uniform float weights[5];
    out vec4 color;
    void main() {
      float dotShape=1.-smoothstep(.05,.5,length(gl_PointCoord-.5));
      float a=brightness*dotShape;
      vec3 tint=weights[0]*vec3(.34,.97,.55)+weights[1]*vec3(1.,.34,.18)
        +weights[2]*vec3(.98,.71,.28)+weights[3]*vec3(.79,.88,1.)+weights[4]*vec3(.22,.73,.84);
      color=vec4(mix(tint,tint*.42+vec3(.58),depth)*a,a);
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
    if (lastScene !== section) {
      document.body.dataset.scene = section;
      lastScene = section;
    }
    const mobile = narrow.matches;
    const base = Math.min(width * (mobile ? .32 : .184), height * (mobile ? .205 : .275));
    const heroY = hero.height * .49;
    let x = ease(width * (mobile ? .52 : .54), width * (mobile ? .78 : .74), progress);
    let y = height - ease(heroY, height * (mobile ? .19 : .48), progress);
    let r = base * ease(1, mobile ? .48 : 1.19, progress);
    let opacity = 1;
    if (inResult) {
      const orbit = stage.getBoundingClientRect();
      const evolution = evolutionDisplay.getBoundingClientRect();
      const stageVisible = orbit.height && orbit.bottom > 0 && orbit.top < height;
      if (stageVisible) {
        x = orbit.left + orbit.width / 2;
        y = height - (orbit.top + orbit.height / 2);
        r = Math.min(orbit.width, orbit.height) * .255 * zoom;
      } else if (evolution.height && (evolution.top < height * 1.35 || level > 0)) {
        x = evolution.right - Math.min(evolution.width * .20, 113);
        y = height - Math.max(height * .23, Math.min(evolution.top + evolution.height / 2, height * .73));
        r = Math.min(evolution.width * .14, 83);
        if (evolution.top > height || evolution.bottom < 0) {
          x = mobile ? width - 54 : width * .82;
          opacity = mobile ? .48 : .8;
          r = mobile ? 36 : Math.min(base * .62, 110);
        }
      } else {
        x = width * .82;
        y = height * .72;
        r = base * (mobile ? .40 : .8);
        opacity = orbit.height && orbit.top < height * 1.25 ? 0 : 1;
      }
    }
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
        ['resolution', 'center', 'tilt', 'orientation', 'radius', 'time', 'signal', 'dissolve', 'pulse', 'reveal', 'dna', 'energy', 'completion', 'spinAngle', 'weights[0]']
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
    let energy = 0;
    let spinAngle = 0;
    let currentSeed = 0;
    let lastOpacity = -1;

    function draw(now) {
      frame = 0;
      if (!visible || document.hidden || gl.isContextLost()) return;
      const delta = previous ? Math.min((now - previous) / 1000, .12) : .016;
      previous = now;
      const reduced = motion.matches;
      if (!reduced) {
        elapsed += delta;
        formationTime += delta;
      }
      const amount = reduced ? 1 : 1 - Math.exp(-delta * 5);
      const layout = measure();
      if (!layout.width || !layout.height) return;
      if (lastOpacity !== layout.opacity) {
        canvas.style.opacity = layout.opacity;
        lastOpacity = layout.opacity;
      }
      if (!layout.opacity) return;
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
      completion = reduced ? 0 : Math.max(0, completion - delta * .72);
      energy = ease(energy, level, amount);
      currentSeed = ease(currentSeed, seed, amount);
      if (!reduced && !drag) {
        spinAngle = (spinAngle + delta * (.085 + currentSeed * .10 + weights[1] * .12 + weights[4] * .045 + energy * .069)) % (2 * Math.PI);
      }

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
        gl.uniform2f(u.orientation, yaw - Math.min(1, scrollY / innerHeight) * .4, pitch);
        gl.uniform1f(u.dna, currentSeed);
        gl.uniform1f(u.energy, energy);
        gl.uniform1f(u.completion, completion);
        gl.uniform1f(u.spinAngle, reduced ? 0 : spinAngle);
        gl.uniform1f(u.radius, Math.max(1, view.r));
        gl.uniform1f(u.time, elapsed);
        gl.uniform1f(u.signal, influence);
        gl.uniform1f(u.dissolve, scatter);
        gl.uniform1f(u.pulse, pulse);
        gl.uniform1f(u.reveal, reduced ? 1 : Math.min(1, formationTime / .95));
        gl.uniform1fv(u['weights[0]'], weights);
        if (shaderProgram === globe.shaderProgram) gl.drawArrays(gl.TRIANGLES, 0, 3);
        else if (!reduced) gl.drawArrays(gl.POINTS, 0, narrow.matches ? 640 : 2100);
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
      const key = [targetWeights.join(','), signal, seed, level, yaw, pitch].join(':');
      if (key === lastKey) return;
      lastKey = key;
      const shift = signal * .045 + seed * 3 + yaw;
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
          const value = field(px+shift, py+pitch, pz);
          const vein = Math.max(0, 1 - Math.abs(value) * 2.3);
          const contour = Math.pow(.5+.5*Math.cos(value*22), 12)*.13;
          const rim = Math.pow(1-pz, 3)*.29;
          const pixel = (row * size + col) * 4;
          const shade = .055 + light*.10 + rim + vein*(.14+.84*light) + contour + level*.04;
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

  const setZoom = (value) => {
    zoom = Math.max(.68, Math.min(1.30, value));
    document.querySelector('#zoom-in').disabled = zoom === 1.30;
    document.querySelector('#zoom-out').disabled = zoom === .68;
    redraw();
  };
  document.querySelector('#zoom-in').addEventListener('click', () => setZoom(zoom + .13));
  document.querySelector('#zoom-out').addEventListener('click', () => setZoom(zoom - .13));
  document.querySelector('#zoom-reset').addEventListener('click', () => {
    yaw = pitch = 0;
    setZoom(1);
  });
  control.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    control.setPointerCapture(event.pointerId);
  });
  control.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    yaw += (event.clientX - drag.x) * .012;
    pitch = Math.max(-1.5, Math.min(1.5, pitch + (event.clientY - drag.y) * .012));
    drag.x = event.clientX;
    drag.y = event.clientY;
    redraw();
  });
  control.addEventListener('lostpointercapture', () => { drag = null; });
  control.addEventListener('keydown', (event) => {
    const arrows = { ArrowLeft: [-.18, 0], ArrowRight: [.18, 0], ArrowUp: [0, -.18], ArrowDown: [0, .18] };
    if (!arrows[event.key]) return;
    event.preventDefault();
    const [dx, dy] = arrows[event.key];
    yaw += dx;
    pitch = Math.max(-1.5, Math.min(1.5, pitch + dy));
    redraw();
  });

  return {
    input() { signal = (signal + 1) % 8; redraw(); },
    loading(value) { pending = value; redraw(); },
    result(saju) {
      const signature = [saju.yearPillar, saju.monthPillar, saju.dayPillar, saju.timePillar,
        ...keys.map((key) => saju.elements[key])].join('|');
      let hash = 2166136261;
      for (const character of signature) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
      seed = (hash >>> 0) / 4294967296;
      const counts = keys.map((key) => saju.elements[key]);
      const sum = counts.reduce((total, count) => total + count, 0);
      distribution = sum ? counts.map((count) => count / sum) : [0, 0, 0, 0, 1];
      targetWeights.splice(0, 5, ...distribution);
      signal = yaw = pitch = 0;
      pulse = 1;
      completion = 0;
      wave.getAnimations().forEach((animation) => animation.cancel());
      setZoom(1);
    },
    element(key) {
      targetWeights.splice(0, 5, ...(key ? keys.map((name) => Number(name === key)) : distribution));
      redraw();
    },
    evolution(value, increased) {
      level = value;
      if (increased) pulse = 1;
      if (value !== 3) {
        completion = 0;
        wave.getAnimations().forEach((animation) => animation.cancel());
      } else if (increased && !motion.matches) {
        completion = 1;
        wave.animate([
          { transform: 'translate(-50%, -50%) scale(.2)', opacity: .85 },
          { transform: 'translate(-50%, -50%) scale(1.75)', opacity: 0 },
        ], { duration: 1050, easing: 'cubic-bezier(.15,.55,.4,1)' });
      }
      redraw();
    },
  };
})();
