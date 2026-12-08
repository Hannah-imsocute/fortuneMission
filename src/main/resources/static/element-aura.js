const elementAura = (() => {
  const field = document.querySelector('.atmosphere-field');
  const canvas = document.querySelector('.element-aura');
  const stage = document.querySelector('#dna-stage');
  const card = document.querySelector('#result');
  const mobile = matchMedia('(max-width: 680px)');
  const tau = 2 * Math.PI;
  let element;

  function align() {
    const box = stage.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const result = card.getBoundingClientRect();
    field.style.setProperty('--aura-x', `${box.left - result.left + box.width / 2}px`);
    field.style.setProperty('--aura-y', `${box.top - result.top + box.height / 2}px`);
    field.style.setProperty('--aura-size', `${Math.max(box.width, box.height) * 1.94}px`);
  }

  const observer = new ResizeObserver(align);
  observer.observe(stage);
  observer.observe(card);
  document.fonts.ready.then(align);

  function draw() {
    if (!element) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const resolution = mobile.matches ? 576 : 880;
    canvas.width = canvas.height = resolution;
    ctx.setTransform(resolution / 1000, 0, 0, resolution / 1000, resolution / 2, resolution / 2);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    let seed = 653;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    }

    function trace(points) {
      ctx.beginPath();
      points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    }

    function flowing(color, highlight, width) {
      ctx.lineWidth = width * 4;
      ctx.strokeStyle = color;
      ctx.globalAlpha = .14;
      ctx.stroke();
      ctx.lineWidth = width * 1.7;
      ctx.globalAlpha = .36;
      ctx.stroke();
      ctx.lineWidth = width * .45;
      ctx.strokeStyle = highlight;
      ctx.globalAlpha = .74;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function corona(angle, radius, width, primary, secondary) {
      const [x, y] = [Math.cos(angle), Math.sin(angle)];
      const gradient = ctx.createLinearGradient(x * 121, y * 121, x * radius, y * radius);
      gradient.addColorStop(0, primary);
      gradient.addColorStop(.47, secondary);
      gradient.addColorStop(1, 'transparent');
      ctx.beginPath();
      ctx.moveTo(x * 122 - y * width, y * 122 + x * width);
      ctx.quadraticCurveTo(x * radius * .73 - y * width * 2, y * radius * .73 + x * width * 2, x * radius, y * radius);
      ctx.quadraticCurveTo(x * radius * .68 + y * width, y * radius * .68 - x * width, x * 122 + y * width, y * 122 - x * width);
      ctx.fillStyle = gradient;
      ctx.fill();
    }

    function orbit(radius, flatten, angle, bend) {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      return Array.from({ length: 121 }, (_, i) => {
        const t = i / 120 * tau;
        const x = Math.cos(t) * radius;
        const y = Math.sin(t) * radius * flatten + Math.sin(t * 3) * bend;
        return [x * cos - y * sin, x * sin + y * cos];
      });
    }

    function glint(x, y, size, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y - size);
      ctx.lineTo(x + size * .38, y);
      ctx.lineTo(x, y + size);
      ctx.lineTo(x - size * .38, y);
      ctx.fill();
    }

    const painters = {
      목() {
        // Curving main shoots split into thinner, outward-reaching branches.
        for (let i = 0; i < 17; i++) {
          const angle = tau * i / 17 + random() * .16;
          const reach = 260 + random() * 185;
          const curve = .3 + random() * .48;
          const shoot = (t, fork = 0) => {
            const radius = 116 + (reach - 116) * t;
            const direction = angle + curve * t + Math.sin(t * 5) * .13 + fork;
            return [Math.cos(direction) * radius, Math.sin(direction) * radius];
          };
          trace(Array.from({ length: 37 }, (_, j) => shoot(j / 36)));
          flowing('#1ce290', '#9fffd0', 3.8);
          for (const side of [-1, 1]) {
            const start = .35 + random() * .25;
            trace(Array.from({ length: 20 }, (_, j) => {
              const t = j / 19;
              return shoot(start + t * .34, side * t * .24);
            }));
            flowing('#0db678', '#51f2ac', 2.1);
          }
          glint(...shoot(.94), 4, '#8affc8');
        }
      },
      화() {
        for (let i = 0; i < 42; i++) {
          const angle = tau * i / 42 + random() * .16;
          const radius = 208 + 154 * random() ** 2 + 65 * Math.max(0, -Math.sin(angle));
          corona(angle, radius, 8 + random() * 15, '#ffd28c', '#f64725a0');
        }
        for (let i = 0; i < 3; i++) {
          const radius = 133 + i * 15;
          trace(Array.from({ length: 121 }, (_, j) => {
            const angle = tau * j / 120;
            const wave = radius + 9 * Math.sin(angle * 7 + i) + 5 * Math.cos(angle * 13);
            return [Math.cos(angle) * wave, Math.sin(angle) * wave];
          }));
          flowing('#ff5327', i === 0 ? '#ffe0a6' : '#ff8751', 5 - i);
        }
      },
      토() {
        const angle = -.33;
        for (let i = 0; i < 7; i++) {
          trace(orbit(176 + i * 32, .38, angle, 4));
          flowing('#dfa242', '#ffe3a1', i % 2 === 0 ? 4 : 1.7);
        }
        for (let i = 0; i < (mobile.matches ? 165 : 310); i++) {
          const t = random() * tau;
          const radius = 150 + random() * 240;
          const x = Math.cos(t) * radius;
          const y = Math.sin(t) * radius * .39 + (random() - .5) * 73;
          const size = 1 + random() * 4;
          ctx.globalAlpha = .18 + random() * .6;
          glint(x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle), size, '#ffcf78');
        }
        ctx.globalAlpha = 1;
      },
      금() {
        for (let i = 0; i < 23; i++) {
          const angle = i / 23 * tau;
          const reach = 230 + random() * 195;
          const width = 2 + random() * 7;
          corona(angle, reach, width, '#ffffff', '#c3deffa5');
          const distance = 186 + random() * 143;
          ctx.save();
          ctx.rotate(angle + Math.PI / 2);
          glint(0, -distance, 10 + random() * 22, '#b9d9ff88');
          glint(0, -distance, 6 + random() * 9, '#e9f5ffeb');
          ctx.restore();
        }
        trace(Array.from({ length: 13 }, (_, i) => {
          const angle = tau * i / 12;
          const radius = i % 2 === 0 ? 178 : 235;
          return [Math.cos(angle) * radius, Math.sin(angle) * radius];
        }));
        flowing('#b2d1fc', '#deeaff', 2.8);
      },
      수() {
        for (let i = 0; i < 9; i++) {
          const radius = 156 + i * 24;
          const points = orbit(radius, .57 + (i % 3) * .09, -.7 + i * .16, 19 + (i % 3) * 9);
          trace(points);
          flowing('#267fe7', i % 2 === 0 ? '#a5eaff' : '#54b7ff', i % 3 === 0 ? 9 : 4.5);
        }
      },
    };
    painters[element]();

    for (let i = 0; i < (mobile.matches ? 38 : 78); i++) {
      const angle = random() * tau;
      const radius = 150 + random() * 280;
      ctx.globalAlpha = .16 + random() * .37;
      glint(Math.cos(angle) * radius, Math.sin(angle) * radius, 1 + random() * 3.5, '#e1f3ff');
    }
    ctx.globalAlpha = 1;
  }

  mobile.addEventListener('change', draw);
  return {
    show(dominant) {
      element = dominant;
      align();
      draw();
    },
  };
})();
