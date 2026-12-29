/** The Scan It mark on a 101 × 101 grid: three QR corners, and a reward coin with a tick in place of the fourth. */
export const MARK = {
  eye: "M10 0h24a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10h-24a10 10 0 0 1-10-10v-24a10 10 0 0 1 10-10zM12 9a3 3 0 0 0-3 3v20a3 3 0 0 0 3 3h20a3 3 0 0 0 3-3v-20a3 3 0 0 0-3-3zM18.5 15h7a3.5 3.5 0 0 1 3.5 3.5v7a3.5 3.5 0 0 1-3.5 3.5h-7a3.5 3.5 0 0 1-3.5-3.5v-7a3.5 3.5 0 0 1 3.5-3.5z",
  eyes: [[0, 0], [56, 0], [0, 56]],
  tick: "M68 78.5l7 7 13.5-14",
  size: 101,
} as const;
