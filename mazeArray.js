export const leftMaze = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
  [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1],
  [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1],
  [1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1],
  [1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1],
  [1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1],
  [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
  [1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1],
  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
  [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1],
  [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

export function generateRandomMaze() {
  const rows = 15;
  const cols = 15;

  const maze = Array(rows)
    .fill()
    .map(() => Array(cols).fill(1));

  const cellRows = 7;
  const cellCols = 7;
  const visited = Array(cellRows)
    .fill()
    .map(() => Array(cellCols).fill(false));

  let startCellX = Math.floor(Math.random() * cellRows);
  let startCellY = Math.floor(Math.random() * cellCols);
  const stack = [[startCellX, startCellY]];
  visited[startCellX][startCellY] = true;

  maze[2 * startCellX + 1][2 * startCellY + 1] = 0;

  const directions = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const unvisitedNeighbors = [];

    for (const [dx, dy] of directions) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (
        nx >= 0 &&
        nx < cellRows &&
        ny >= 0 &&
        ny < cellCols &&
        !visited[nx][ny]
      ) {
        unvisitedNeighbors.push([nx, ny, dx, dy]);
      }
    }

    if (unvisitedNeighbors.length > 0) {
      const [nx, ny, dx, dy] =
        unvisitedNeighbors[
          Math.floor(Math.random() * unvisitedNeighbors.length)
        ];

      const wallX = 2 * cx + 1 + dx;
      const wallY = 2 * cy + 1 + dy;
      maze[wallX][wallY] = 0;
      maze[2 * nx + 1][2 * ny + 1] = 0;
      visited[nx][ny] = true;
      stack.push([nx, ny]);
    } else {
      stack.pop();
    }
  }

  maze[14][1] = 1;
  maze[13][1] = 0;
  maze[14][1] = 1;

  maze[0][14] = 1;
  maze[1][14] = 0;
  maze[0][13] = 1;
  return maze;
}
