import './score-aura.css';
import { motion, useReducedMotion, type Transition } from 'motion/react';

type Four = [number, number, number, number];
const all = (n: number): Four => [n, n, n, n];

/**
 * The drifting gradient behind the Reliability Score popup: Figma "Profile Cards" (3264:11765),
 * seven blurred shapes on a 6s timeline with keyframes at 0, 1/3, 2/3 and 1.
 * `img` is the exported SVG's size (the shape plus its blur); x/y/w/h/scale/rotate are Figma's own tracks.
 * Figma's last keyframe doesn't meet its first, so the timeline plays back and forth instead of jumping.
 */
type Shape = {
  img: [number, number];
  left: number;
  top: number;
  width: number;
  height: number;
  base?: number;
  x: Four;
  y: Four;
  w: Four;
  h: Four;
  scale?: Four;
  rotate?: Four;
};

const SHAPES: Shape[] = [
  { img: [352.366, 386.713], left: -31, top: 231, width: 172.366, height: 206.713, x: [-15, -23.3, 152.62, 102.07], y: [-173, 26.13, 29.13, -11.27], w: [172.37, 191.59, 191.59, 297.37], h: [206.71, 222.35, 222.35, 261.3], scale: [1, 0.767, 1.074, 1.074] },
  { img: [316, 366.542], left: 262.53, top: -44.73, width: 136, height: 186.542, base: 100.99, x: [58.95, -111, -248, -188.05], y: [0.43, 0, 11, 0.42], w: [157.43, 157.43, 157.43, 226.24], h: [259.75, 259.75, 259.75, 322.78] },
  { img: [553.507, 358], left: 42.2, top: 264.71, width: 373.507, height: 178, base: -20.08, x: [-126, 44.64, 130.56, 131.83], y: [-14.36, -34.99, -135.43, -274.28], w: all(462.76), h: all(220.54), scale: [1, 1.489, 1.489, 1.489], rotate: [0, -28.73, -131.07, -188.14] },
  { img: [355.773, 334.884], left: 335, top: 265, width: 175.773, height: 154.884, x: [0, -39, -404.38, 1.95], y: [0, 18, -30.16, 4.77], w: [175.77, 206.77, 206.77, 206.77], h: [154.88, 193.88, 193.88, 193.88], scale: [1, 1, 1.432, 1.185] },
  { img: [372.722, 395], left: 278, top: 265, width: 192.722, height: 215, x: [0, 44.64, 27.93, -100.03], y: [0, -34.99, -273.15, -296.78], w: [192.72, 192.72, 163.83, 163.83], h: [215, 215, 186.99, 186.99], scale: [1, 1.489, 1.489, 1.489], rotate: [0, -28.73, -28.73, -28.73] },
  { img: [353.273, 356], left: 298, top: -32, width: 173.273, height: 176, x: [-70.5, -111, -282, -396.08], y: [110.39, 0, 92, 205.3], w: [260.31, 173.27, 285.27, 285.27], h: [198.9, 176, 232, 232], scale: all(0.873), rotate: [0, 0, 0, 116.92] },
  { img: [372.722, 395], left: -41, top: -32, width: 192.722, height: 215, x: [50, -55.31, 19.41, 47.3], y: [-51, 60.85, 275.32, 350.18], w: [343, 343, 106.42, 137.84], h: [348, 196.4, 38.57, 47.45], scale: [1, 1.194, 4.211, 4.211] },
];

/** Figma grows shapes from their top-left corner; here they scale from the centre, so shift by half the growth. */
const tracks = SHAPES.map(({ width, height, base = 0, x, y, w, h, scale = all(1), rotate = all(0) }) => {
  const rad = (base * Math.PI) / 180;
  const grow = w.map((v, i) => [(v - width) / 2, (h[i] - height) / 2]);
  return {
    move: {
      x: x.map((v, i) => v + grow[i][0] * Math.cos(rad) - grow[i][1] * Math.sin(rad)),
      y: y.map((v, i) => v + grow[i][0] * Math.sin(rad) + grow[i][1] * Math.cos(rad)),
      rotate: rotate.map((v) => v + base),
    },
    size: {
      scaleX: w.map((v, i) => (v / width) * scale[i]),
      scaleY: h.map((v, i) => (v / height) * scale[i]),
    },
  };
});

const LOOP: Transition = { duration: 6, times: [0, 1 / 3, 2 / 3, 1], ease: 'linear', repeat: Infinity, repeatType: 'mirror' };

export function ScoreAura() {
  const still = useReducedMotion();
  return (
    <motion.div className="aura" aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
      {SHAPES.map(({ img, left, top, width, height, base = 0 }, i) => (
        <motion.div
          key={i}
          className="aura__shape"
          style={{ left, top, width, height, rotate: base }}
          animate={still ? undefined : tracks[i].move}
          transition={LOOP}
        >
          <motion.img
            src={`/figma/score-aura-${i + 1}.svg`}
            width={img[0]}
            height={img[1]}
            style={{ left: (width - img[0]) / 2, top: (height - img[1]) / 2 }}
            alt=""
            animate={still ? undefined : tracks[i].size}
            transition={LOOP}
          />
        </motion.div>
      ))}
    </motion.div>
  );
}
