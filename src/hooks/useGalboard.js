import { useEffect, useMemo, useRef, useState } from "react";
import { galboardDb } from "../services/galboardDb";
import {
  createBoardModel,
  sortBoards,
  withBoardCamera,
  withBoardOffset,
} from "../models/boardModels";
import {
  copySelectedBlocks,
  createImageBlock,
  createTextBlock,
  layerBackward,
  layerForward,
  layerToBack,
  layerToFront,
  moveBlocksByIds,
  nextLayer,
  pasteBlocks,
  scaleBlocksByIds,
  selectAllBlocks,
  selectOneOrKeepGroup,
  sortBlocks,
  toggleSelection,
  updateTextBlock,
} from "../models/blockModels";

const ACTIVE_BOARD_KEY = "galboard_active_board";
const MIGRATION_KEY = "galboard_indexeddb_migrated";

export function useGalboard() {
  const [boards, setBoards] = useState([]);
  const [activeBoardId, setActiveBoardId] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [ready, setReady] = useState(false);
  const [warning, setWarning] = useState("");
  const undoStack = useRef([]);

  const activeBoard = useMemo(
    () => boards.find((board) => board.id === activeBoardId) ?? null,
    [boards, activeBoardId]
  );

  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        await galboardDb.init();
        await migrateLocalStorageIfNeeded();

        let loadedBoards = sortBoards(await galboardDb.getBoards());

        if (loadedBoards.length === 0) {
          const board = createBoardModel("Board 01");
          await galboardDb.createBoard(board.name).then(async (created) => {
            loadedBoards = [created];
          });
        }

        const savedActiveId = localStorage.getItem(ACTIVE_BOARD_KEY);
        const activeId = loadedBoards.some((board) => board.id === savedActiveId)
          ? savedActiveId
          : loadedBoards[0].id;
        const loadedBlocks = sortBlocks(await galboardDb.getBlocks(activeId));

        if (!alive) return;

        setBoards(loadedBoards);
        setActiveBoardId(activeId);
        setBlocks(loadedBlocks);
        setReady(true);
      } catch {
        if (!alive) return;
        setWarning("Could not open the local database.");
        setReady(true);
      }
    }

    load();

    return () => {
      alive = false;
    };
  }, []);

  async function switchBoard(boardId) {
    const board = boards.find((item) => item.id === boardId);

    if (!board || boardId === activeBoardId) return;

    localStorage.setItem(ACTIVE_BOARD_KEY, boardId);
    setActiveBoardId(boardId);
    setSelectedIds([]);
    undoStack.current = [];
    setBlocks(sortBlocks(await galboardDb.getBlocks(boardId)));
  }

  async function createBoard() {
    const board = await galboardDb.createBoard(`Board ${padBoardNumber(boards.length + 1)}`);
    const nextBoards = sortBoards([...boards, board]);

    setBoards(nextBoards);
    setActiveBoardId(board.id);
    setBlocks([]);
    setSelectedIds([]);
    undoStack.current = [];
    localStorage.setItem(ACTIVE_BOARD_KEY, board.id);
  }

  async function deleteBoard(boardId) {
    const remainingBoards = boards.filter((board) => board.id !== boardId);

    await galboardDb.deleteBoard(boardId);

    if (remainingBoards.length === 0) {
      const board = await galboardDb.createBoard("Board 01");

      setBoards([board]);
      setActiveBoardId(board.id);
      setBlocks([]);
      setSelectedIds([]);
      undoStack.current = [];
      localStorage.setItem(ACTIVE_BOARD_KEY, board.id);
      return;
    }

    const nextBoards = sortBoards(remainingBoards);
    const nextActiveId =
      boardId === activeBoardId ? nextBoards[0].id : activeBoardId;

    setBoards(nextBoards);
    setActiveBoardId(nextActiveId);
    setSelectedIds([]);
    undoStack.current = [];
    setBlocks(sortBlocks(await galboardDb.getBlocks(nextActiveId)));
    localStorage.setItem(ACTIVE_BOARD_KEY, nextActiveId);
  }

  async function renameBoard(boardId, name) {
    const board = boards.find((item) => item.id === boardId);
    const nextName = name.trim();

    if (!board || !nextName) return;

    const updatedBoard = {
      ...board,
      name: nextName,
      updatedAt: Date.now(),
    };

    setBoards((prev) =>
      sortBoards(
        prev.map((item) => (item.id === boardId ? updatedBoard : item))
      )
    );
    await galboardDb.updateBoard(updatedBoard);
  }

  async function updateOffset(offset) {
    if (!activeBoard) return;

    const updatedBoard = withBoardOffset(activeBoard, offset);
    setBoards((prev) =>
      prev.map((board) => (board.id === updatedBoard.id ? updatedBoard : board))
    );
    await galboardDb.updateBoard(updatedBoard);
  }

  async function updateCamera(camera) {
    if (!activeBoard) return;

    const updatedBoard = withBoardCamera(activeBoard, camera);
    setBoards((prev) =>
      prev.map((board) => (board.id === updatedBoard.id ? updatedBoard : board))
    );
    await galboardDb.updateBoard(updatedBoard);
  }

  async function createText(point) {
    if (!activeBoardId) return;

    pushUndo();
    const block = createTextBlock(activeBoardId, point, nextLayer(blocks));

    setBlocks((prev) => sortBlocks([...prev, block]));
    setSelectedIds([block.id]);
    await galboardDb.createBlock(block);
  }

  async function createImage(imageData, point) {
    if (!activeBoardId) return;

    pushUndo();
    const block = createImageBlock(activeBoardId, imageData, point, nextLayer(blocks));

    setBlocks((prev) => sortBlocks([...prev, block]));
    setSelectedIds([block.id]);
    await galboardDb.createBlock(block);
  }

  function selectAll() {
    setSelectedIds(selectAllBlocks(blocks));
  }

  function clearSelection() {
    setSelectedIds([]);
  }

  function selectBlock(id, additive = false) {
    setSelectedIds((prev) =>
      additive ? toggleSelection(prev, id) : selectOneOrKeepGroup(prev, id)
    );
  }

  function selectBlockOnly(id) {
    setSelectedIds([id]);
  }

  async function deleteSelected() {
    const deletingIds = selectedIds;

    if (deletingIds.length === 0) return;

    pushUndo();
    setBlocks((prev) =>
      prev.filter((block) => !deletingIds.includes(block.id))
    );
    setSelectedIds([]);
    await galboardDb.deleteBlocks(deletingIds);
  }

  function copySelected() {
    return copySelectedBlocks(blocks, selectedIds);
  }

  async function pasteCopied(copiedBlocks) {
    if (!activeBoardId || copiedBlocks.length === 0) return [];

    pushUndo();
    const pasted = pasteBlocks(copiedBlocks, activeBoardId, nextLayer(blocks));

    setBlocks((prev) => sortBlocks([...prev, ...pasted]));
    setSelectedIds(selectAllBlocks(pasted));
    await Promise.all(pasted.map((block) => galboardDb.createBlock(block)));

    return pasted;
  }

  async function moveBlocks(ids, dx, dy) {
    pushUndo();
    const updated = moveBlocksByIds(blocks, ids, dx, dy);

    setBlocks(sortBlocks(updated));
    await galboardDb.updateBlocks(updated.filter((block) => ids.includes(block.id)));
  }

  async function scaleBlocks(ids, scaleFactor) {
    pushUndo();
    const updated = scaleBlocksByIds(blocks, ids, scaleFactor);

    setBlocks(sortBlocks(updated));
    await galboardDb.updateBlocks(updated.filter((block) => ids.includes(block.id)));
  }

  async function updateText(id, text, size) {
    pushUndo();
    const updated = updateTextBlock(blocks, id, text, size);
    const changed = updated.find((block) => block.id === id);

    setBlocks(sortBlocks(updated));
    if (changed) {
      await galboardDb.updateBlock(changed);
    }
  }

  async function moveLayer(action) {
    if (selectedIds.length === 0) return;

    pushUndo();
    let updated;

    if (action === "front") updated = layerToFront(blocks, selectedIds);
    else if (action === "back") updated = layerToBack(blocks, selectedIds);
    else if (action === "forward") updated = layerForward(blocks, selectedIds);
    else updated = layerBackward(blocks, selectedIds);

    setBlocks(updated);
    await galboardDb.updateBlocks(updated);
  }

  async function undo() {
    const snapshot = undoStack.current.pop();

    if (!snapshot || !activeBoardId) return;

    const restoredBlocks = sortBlocks(snapshot.blocks);

    setBlocks(restoredBlocks);
    setSelectedIds(snapshot.selectedIds);
    await galboardDb.clearBoard(activeBoardId);
    await Promise.all(restoredBlocks.map((block) => galboardDb.createBlock(block)));
  }

  function pushUndo() {
    undoStack.current = [
      ...undoStack.current.slice(-39),
      {
        blocks: blocks.map((block) => ({ ...block })),
        selectedIds: [...selectedIds],
      },
    ];
  }

  return {
    ready,
    warning,
    boards,
    activeBoard,
    blocks,
    selectedIds,
    switchBoard,
    createBoard,
    deleteBoard,
    renameBoard,
    updateOffset,
    updateCamera,
    createText,
    createImage,
    selectAll,
    clearSelection,
    selectBlock,
    selectBlockOnly,
    deleteSelected,
    copySelected,
    pasteCopied,
    moveBlocks,
    scaleBlocks,
    updateText,
    moveLayer,
    undo,
  };
}

async function migrateLocalStorageIfNeeded() {
  if (localStorage.getItem(MIGRATION_KEY)) return;

  const savedBlocks = readJSON("galboard_blocks", null);
  const oldImages = readJSON("galboard_images", []);
  const oldTexts = readJSON("galboard_texts", []);
  const oldBlocks =
    savedBlocks ??
    [
      ...oldImages.map((image) => ({ ...image, type: "image" })),
      ...oldTexts.map((text) => ({ ...text, type: "text" })),
    ];

  if (!oldBlocks || oldBlocks.length === 0) {
    localStorage.setItem(MIGRATION_KEY, "1");
    return;
  }

  const board = await galboardDb.createBoard("Board 01");
  const offset = readJSON("galboard_offset", { x: 0, y: 0 });
  const updatedBoard = withBoardOffset(board, offset);
  updatedBoard.zoom = readJSON("galboard_zoom", 1);
  await galboardDb.updateBoard(updatedBoard);

  const now = Date.now();
  const blocks = oldBlocks.map((block, index) => ({
    id: block.id ?? crypto.randomUUID(),
    boardId: board.id,
    type: block.type,
    x: block.x ?? 0,
    y: block.y ?? 0,
    text: block.type === "text" ? block.text ?? "text" : undefined,
    width: block.width,
    height: block.height,
    imageData: block.type === "image" ? block.imageData ?? block.src : undefined,
    scale: block.scale ?? 1,
    layer: index + 1,
    createdAt: block.createdAt ?? now + index,
    updatedAt: block.updatedAt ?? now + index,
  }));

  await Promise.all(blocks.map((block) => galboardDb.createBlock(block)));
  localStorage.setItem(ACTIVE_BOARD_KEY, board.id);
  localStorage.setItem(MIGRATION_KEY, "1");
}

function readJSON(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

function padBoardNumber(number) {
  return String(number).padStart(2, "0");
}
