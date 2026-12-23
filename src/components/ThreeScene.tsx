
"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { quadVert, voidFrag, postFrag } from "./shaders";

export default function ThreeScene() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger);

    const calm = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const renderer = new THREE.WebGLRenderer();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.autoClear = false;

    const canvas = renderer.domElement;
    canvas.className = "stage";
    root.prepend(canvas);

    const u = {
      uTime: { value: 0 },
      uOpen: { value: calm ? 1 : 0 },
      uDive: { value: 0 },
      uSpeed: { value: 0 },
      uAspect: { value: 1 },
      uMap: { value: null as THREE.Texture | null },
    };

    const target = new THREE.WebGLRenderTarget(1, 1, {
      samples: 4,
    });

    u.uMap.value = target.texture;

    const flat = new THREE.OrthographicCamera(
      -1,
      1,
      1,
      -1,
      0,
      1
    );

    const plane = new THREE.PlaneGeometry(2, 2);

    const material = (fragmentShader: string) =>
      new THREE.ShaderMaterial({
        uniforms: u,
        vertexShader: quadVert,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
      });

    const voidMat = material(voidFrag);
    const postMat = material(postFrag);

    const back = new THREE.Scene().add(
      new THREE.Mesh(plane, voidMat)
    );

    const front = new THREE.Scene().add(
      new THREE.Mesh(plane, postMat)
    );

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      40,
      1,
      0.1,
      100
    );

    camera.position.z = 14;

    scene.add(new THREE.AmbientLight(0x35204a, 1.2));

    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-6, 4, 5);

    const blood = new THREE.DirectionalLight(0xff0022, 4);
    blood.position.set(7, -3, 2);

    scene.add(key, blood);

    const hero = new THREE.Group();
    const swarm = new THREE.Group();

    scene.add(hero, swarm);

    let alive = true;

    new GLTFLoader().load(
      "/scene.gltf",
      (gltf) => {
        if (!alive) {
          gltf.scene.traverse((object) => {
            if (object instanceof THREE.Mesh) {
              object.geometry.dispose();

              const materials = Array.isArray(object.material)
                ? object.material
                : [object.material];

              materials.forEach((material) => material.dispose());
            }
          });

          return;
        }

        const box = new THREE.Box3().setFromObject(gltf.scene);
        const size = box.getSize(new THREE.Vector3());

        const unit = 1 / Math.max(size.x, size.y, size.z);
        const center = box.getCenter(new THREE.Vector3());

        const eye = () => {
          const model = gltf.scene.clone();

          model.scale.multiplyScalar(unit);
          model.position.sub(center).multiplyScalar(unit);

          return new THREE.Group().add(model);
        };

        hero.add(eye());

        for (let i = 1; i <= 70; i++) {
          const g = eye();

          const a = i * 2.39996;
          const r = 2.6 + Math.sqrt(i) * 0.8;

          g.position.set(
            Math.cos(a) * r,
            Math.sin(a) * r,
            -(i % 9)
          );

          g.userData.size = 0.4 + (i % 5) * 0.18;

          swarm.add(g);
        }
      },
      undefined,
      (error) => {
        console.error("Error loading 3D model:", error);
      }
    );

    const gaze = new THREE.Vector3(0, 0, 8);

    const look = (e: PointerEvent) => {
      gaze.x =
        (e.clientX / window.innerWidth - 0.5) *
        10 *
        camera.aspect;

      gaze.y =
        (0.5 - e.clientY / window.innerHeight) * 10;
    };

    window.addEventListener("pointermove", look);
    window.addEventListener("pointerdown", look);

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;

      renderer.setSize(w, h);

      const px = renderer.getDrawingBufferSize(
        new THREE.Vector2()
      );

      target.setSize(px.x, px.y);

      camera.aspect = u.uAspect.value = w / h;
      camera.updateProjectionMatrix();
    };

    resize();

    window.addEventListener("resize", resize);

    const ctx = gsap.context(() => {
      if (!calm) {
        gsap.to(u.uOpen, {
          value: 1,
          duration: 2.8,
          delay: 0.6,
          ease: "expo.inOut",
        });
      }

      gsap.to(u.uDive, {
        value: 1,
        ease: "none",
        scrollTrigger: {
          trigger: root,
          start: "top top",
          end: "bottom bottom",
          scrub: 1,
          onUpdate: (s) => {
            if (!calm) {
              u.uSpeed.value = Math.min(
                Math.abs(s.getVelocity()) / 3000,
                1
              );
            }
          },
        },
      });

      gsap.utils.toArray<HTMLElement>(".verse").forEach((el) => {
        gsap.fromTo(
          el,
          {
            opacity: 0,
            filter: calm ? "none" : "blur(18px)",
            letterSpacing: calm ? "-0.04em" : "0.3em",
          },
          {
            opacity: 1,
            filter: "blur(0px)",
            letterSpacing: "-0.04em",
            scrollTrigger: {
              trigger: el,
              start: "top 90%",
              end: "top 35%",
              scrub: true,
            },
          }
        );
      });
    }, root);

    const dummy = new THREE.Object3D();
    const smooth = THREE.MathUtils.smoothstep;

    const stare = (o: THREE.Object3D, speed: number) => {
      dummy.position.copy(o.position);
      dummy.lookAt(gaze);
      o.quaternion.slerp(dummy.quaternion, speed);
    };

    renderer.setAnimationLoop((ms) => {
      const d = u.uDive.value;

      u.uTime.value = calm ? 0 : ms / 1000;
      u.uSpeed.value *= 0.93;

      const fall = smooth(d, 0.68, 1);

      hero.scale.setScalar(
        4.2 - smooth(d, 0.05, 0.35) * 2 + fall * 22
      );

      stare(hero, 0.06);

      const born = smooth(d, 0.22, 0.65);

      swarm.rotation.z = d * 2.5;
      swarm.position.z = fall * 18;

      swarm.children.forEach((g, i) => {
        g.scale.setScalar(
          g.userData.size *
            THREE.MathUtils.clamp(born * 90 - i, 0, 1)
        );

        stare(g, 0.02 + (i % 7) * 0.012);
      });

      renderer.setRenderTarget(target);
      renderer.clear();

      renderer.render(back, flat);
      renderer.clearDepth();
      renderer.render(scene, camera);

      renderer.setRenderTarget(null);
      renderer.render(front, flat);
    });

    return () => {
      alive = false;

      ctx.revert();

      renderer.setAnimationLoop(null);

      window.removeEventListener("pointermove", look);
      window.removeEventListener("pointerdown", look);
      window.removeEventListener("resize", resize);

      canvas.remove();

      plane.dispose();
      voidMat.dispose();
      postMat.dispose();
      target.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div ref={ref}>
      <section className="chapter">
        <h1 className="title">
          Ayin<span>Eyes</span>
        </h1>

        <p>The Eye of Eternity. Role para descer.</p>
      </section>

      <section className="chapter">
        <h2 className="verse">Ele acordou.</h2>
      </section>

      <section className="chapter">
        <h2 className="verse right">Não está sozinho.</h2>
      </section>

      <section className="chapter">
        <h2 className="verse">Todos olham para você.</h2>
      </section>

      <section className="chapter end">
        <h2 className="verse">Agora você está dentro.</h2>

        <footer>
          <a
            href="https://github.com/karloslimx"
            target="_blank"
            rel="noopener noreferrer"
          >
            Explore more
          </a>

          <span>karloslimx</span>
        </footer>
      </section>
    </div>
  );
}
