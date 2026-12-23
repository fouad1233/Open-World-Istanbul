import type { Object3D } from 'three/webgpu';
import type { Interactable, LocalText, SoundHandle, Vec3 } from '@contracts';
import '@contracts/ext/interaction.ts';
import type { FixtureName } from '../shapes/index.ts';
import { offset } from './frame.ts';
import type { Room } from './room.ts';

/** Where a device stands and how it reaches the room. */
export class Site {
  readonly room: Room;
  readonly name: FixtureName;
  readonly at: Vec3;
  readonly yaw: number;

  constructor(room: Room, name: FixtureName, at: Vec3, yaw: number) {
    this.room = room;
    this.name = name;
    this.at = at;
    this.yaw = yaw;
  }

  /** Room metres of a point in the frame of the device: x to its left as you face it, -z towards you. */
  point(x: number, y: number, z: number): Vec3 {
    return offset(this.at, this.yaw, [x, y, z]);
  }

  part(name: string): Object3D | undefined {
    return this.room.model.node(`${this.name.id}/${name}`);
  }

  offer(id: string, at: Vec3, prompt: LocalText | (() => LocalText), use: () => void | Promise<void>, more: Partial<Omit<Interactable, 'id' | 'position' | 'prompt' | 'use'>> = {}): void {
    this.room.offer({ id: `${this.room.id}/${this.name.id}/${id}`, at: this.point(...at), radius: 1.1, facing: true, ...more, prompt, use });
  }

  play(id: string, volume = 1, loop = false): SoundHandle | undefined {
    return this.room.play(id, this.point(0, 0.8, -0.3), volume, loop);
  }
}
