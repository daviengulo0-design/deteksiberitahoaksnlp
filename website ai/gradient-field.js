(function () {
  "use strict";

  var canvas = document.getElementById("gradient-field");
  if (!canvas) return;

  var hero = canvas.closest(".hero") || canvas.parentElement;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var FORMS = [
    { edge: "#FFD6E6", warm: "#FF4F7A", cool: "#3A1BD0" },
    { edge: "#FFE9B8", warm: "#FF8A1F", cool: "#B8102C" },
    { edge: "#D6FFF3", warm: "#26DDBC", cool: "#0A36B5" },
    { edge: "#F2FFC2", warm: "#B9EE18", cool: "#0B7A50" },
    { edge: "#E3E8FF", warm: "#6C88FF", cool: "#170E5C" }
  ];

  function rgb(hex) {
    return [
      parseInt(hex.slice(1, 3), 16) / 255,
      parseInt(hex.slice(3, 5), 16) / 255,
      parseInt(hex.slice(5, 7), 16) / 255
    ];
  }

  var COLORS = FORMS.map(function (form) {
    return { edge: rgb(form.edge), warm: rgb(form.warm), cool: rgb(form.cool) };
  });

  var VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

  var FRAGMENT = `precision highp float;
uniform vec2 res;uniform vec2 off;uniform float t;uniform float f0;uniform float f1;uniform float mx;uniform float fade;
uniform vec3 e0;uniform vec3 a0;uniform vec3 b0;uniform vec3 e1;uniform vec3 a1;uniform vec3 b1;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float F(float i,vec2 q){
  if(i<.5) return q.x-(.04+.32*sin(q.y*1.8+.5));
  if(i<1.5) return (-.6+1.1*exp(-(q.x+.12)*(q.x+.12)*2.2)) - q.y*.9;
  if(i<2.5) return q.y-(.04+.28*sin(q.x*2.3+1.1));
  if(i<3.5) return -(q.x+q.y)*.72+.12+.24*sin((q.x-q.y)*2.1);
  return -q.x-.12+.5*exp(-(q.y-.08)*(q.y-.08)*2.6);
}
void main(){
  vec2 fc=gl_FragCoord.xy-off;
  vec2 p=(fc-res*.5)/min(res.x,res.y)*2.;
  vec2 w=vec2(vn(p*.9+vec2(0.,t*.12)),vn(p*.9+vec2(5.2,1.3)-t*.1))-.5;
  vec2 q=p+w*.28;
  float f=mix(F(f0,q),F(f1,q),mx);
  vec3 e=mix(e0,e1,mx),a=mix(a0,a1,mx),b=mix(b0,b1,mx);
  float g=clamp(.5+.8*(q.y*.75-q.x*.35)+(vn(q*1.1+t*.05)-.5)*.4,0.,1.);
  vec3 body=mix(b,a,smoothstep(0.,1.,g));
  vec3 inside=mix(mix(body,e,.82),body,smoothstep(-.04,.7,f));
  float al=smoothstep(-.26,.16,f);
  vec3 dark=vec3(.016,.018,.026)+b*.035;
  vec3 col=mix(dark,inside,al);
  float gn=h(fc+fract(t*7.13)*vec2(91.,37.))-.5;
  float lum=dot(col,vec3(.3,.59,.11));
  col+=gn*(.075+.22*lum*(1.-lum));
  col*=fade;
  gl_FragColor=vec4(col,1.);
}`;

  var gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) {
    canvas.style.display = "none";
    return;
  }

  function compile(type, source) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) || "shader compile failed");
    }
    return shader;
  }

  var program;
  var buffer;
  var u = {};

  try {
    var vs = compile(gl.VERTEX_SHADER, VERTEX);
    var fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || "link failed");
    }
    gl.useProgram(program);

    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    ["res", "off", "t", "f0", "f1", "mx", "fade", "e0", "a0", "b0", "e1", "a1", "b1"].forEach(function (name) {
      u[name] = gl.getUniformLocation(program, name);
    });
  } catch (error) {
    console.error(error);
    canvas.style.display = "none";
    return;
  }

  var HOLD = 1700;
  var MORPH = 1000;
  var INTRO = 900;
  var CYCLE = HOLD + MORPH;
  var REDUCED_EL = 1400;

  function easeInOut(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function sizeCanvas() {
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(1, Math.round(rect.width));
    var h = Math.max(1, Math.round(rect.height));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      return true;
    }
    return false;
  }

  function render(el) {
    var k = Math.floor(el / CYCLE);
    var r = el - k * CYCLE;
    var i0 = k % FORMS.length;
    var i1 = (k + 1) % FORMS.length;
    var mx = r < HOLD ? 0 : easeInOut((r - HOLD) / MORPH);
    var fade = easeInOut(Math.min(1, el / INTRO));
    var from = COLORS[i0];
    var to = COLORS[i1];

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform2f(u.off, 0, 0);
    gl.uniform1f(u.t, el / 1000);
    gl.uniform1f(u.f0, i0);
    gl.uniform1f(u.f1, i1);
    gl.uniform1f(u.mx, mx);
    gl.uniform1f(u.fade, fade);
    gl.uniform3fv(u.e0, from.edge);
    gl.uniform3fv(u.a0, from.warm);
    gl.uniform3fv(u.b0, from.cool);
    gl.uniform3fv(u.e1, to.edge);
    gl.uniform3fv(u.a1, to.warm);
    gl.uniform3fv(u.b1, to.cool);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  var time = reduced ? REDUCED_EL : 0;
  var elapsed = 0;
  var lastFrame = 0;
  var running = false;
  var raf = 0;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!lastFrame) lastFrame = now;
    elapsed += now - lastFrame;
    lastFrame = now;
    time = elapsed;
    render(time);
  }

  function start() {
    if (running || reduced) return;
    running = true;
    lastFrame = 0;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  sizeCanvas();
  render(time);

  if (!reduced) {
    start();
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) start();
        else stop();
      }, { threshold: 0 }).observe(hero);
    }
  }

  function onResize() {
    if (sizeCanvas()) render(time);
  }

  if ("ResizeObserver" in window) {
    new ResizeObserver(onResize).observe(hero);
  } else {
    window.addEventListener("resize", onResize);
  }

  canvas.addEventListener("webglcontextlost", function (event) {
    event.preventDefault();
    stop();
  });

  canvas.addEventListener("webglcontextrestored", function () {
    window.location.reload();
  });
})();
