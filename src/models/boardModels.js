export function createBoardModel(name = "Board 01") {
  const now = Date.now();

  return {
    id: crypto.randomUUID(),
    name,
    createdAt: now,
    updatedAt: now,
    offset: { x: 0, y: 0 },
    zoom: 1,
  };
}

export function sortBoards(boards) {
  return [...boards].sort((a, b) => a.createdAt - b.createdAt);
}

export function withBoardOffset(board, offset) {
  return {
    ...board,
    offset,
    zoom: board.zoom ?? 1,
    updatedAt: Date.now(),
  };
}

export function withBoardCamera(board, camera) {
  return {
    ...board,
    offset: camera.offset,
    zoom: camera.zoom,
    updatedAt: Date.now(),
  };
}
