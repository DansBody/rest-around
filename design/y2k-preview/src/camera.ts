// One camera pose shared by the 3D scene and the HTML layers that pin things to it (toasts, coin pops).
import * as THREE from 'three';

export const FOV = 30;
export const W = 1080;
export const H = 1920;

export const yawAt = (frame: number) => Math.PI / 4 + 0.045 * Math.sin(frame / 70);

/** Where the camera looks and from how far; a composition may move in close (set before rendering). */
export const VIEW = {dist: 80, target: [8.6, -2.6, 7.2] as [number, number, number]};

export function camPose(frame: number) {
	const yaw = yawAt(frame);
	const pitch = 0.64;
	const dist = VIEW.dist;
	const target = new THREE.Vector3(...VIEW.target);
	const pos = new THREE.Vector3(
		target.x + dist * Math.sin(yaw) * Math.cos(pitch),
		target.y + dist * Math.sin(pitch),
		target.z + dist * Math.cos(yaw) * Math.cos(pitch),
	);
	return {pos, target};
}

export function poseCamera(cam: THREE.PerspectiveCamera, frame: number) {
	const {pos, target} = camPose(frame);
	cam.fov = FOV;
	cam.near = 1;
	cam.far = 400;
	cam.position.copy(pos);
	cam.lookAt(target);
	cam.updateProjectionMatrix();
	cam.updateMatrixWorld();
}

const tmp = new THREE.PerspectiveCamera(FOV, W / H, 1, 400);
/** Screen pixel of a world point at this frame. */
export function project(p: [number, number, number], frame: number) {
	poseCamera(tmp, frame);
	const v = new THREE.Vector3(...p).project(tmp);
	return {x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H};
}
