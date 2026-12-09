import * as THREE from "three";

/** Procedural low-poly humanoid with a code-driven run cycle. Swap for a glTF rig later. */
export class CharacterRig {
  readonly root = new THREE.Group();

  private readonly body = new THREE.Group();
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  private runPhase = 0;

  constructor() {
    const skin = new THREE.MeshStandardMaterial({ color: 0xffd7b0, roughness: 0.7 });
    const shirt = new THREE.MeshStandardMaterial({ color: 0xff6b35, roughness: 0.6 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x2b4c7e, roughness: 0.8 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.4 });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.4, 4, 12), shirt);
    torso.position.y = 1.1;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 14), skin);
    head.position.y = 1.68;
    this.body.add(torso, head);

    const eyeGeometry = new THREE.SphereGeometry(0.04, 8, 6);
    for (const x of [-0.09, 0.09]) {
      const eye = new THREE.Mesh(eyeGeometry, dark);
      eye.position.set(x, 1.72, 0.23);
      this.body.add(eye);
    }

    this.leftLeg = this.addLimb(0.12, 0.5, pants, -0.14, 0.75);
    this.rightLeg = this.addLimb(0.12, 0.5, pants, 0.14, 0.75);
    this.leftArm = this.addLimb(0.09, 0.42, skin, -0.4, 1.36);
    this.rightArm = this.addLimb(0.09, 0.42, skin, 0.4, 1.36);

    this.body.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) child.castShadow = true;
    });
    this.root.add(this.body);
  }

  /** @param run normalized running intensity, 0 (idle) to 1 (full speed) */
  animate(dt: number, run: number, speed: number): void {
    this.runPhase += dt * (4 + speed * 1.6);
    const swing = Math.sin(this.runPhase) * 0.9 * run;

    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = -swing;
    this.leftArm.rotation.x = -swing * 0.8;
    this.rightArm.rotation.x = swing * 0.8;
    this.body.position.y = Math.abs(Math.sin(this.runPhase)) * 0.12 * run;
    this.body.rotation.x = 0.18 * run;
  }

  private addLimb(radius: number, length: number, material: THREE.Material, x: number, y: number): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 10), material);
    mesh.position.y = -(length / 2 + radius);
    pivot.add(mesh);
    this.body.add(pivot);
    return pivot;
  }
}
