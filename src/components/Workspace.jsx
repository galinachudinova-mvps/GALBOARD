import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PointerDrag,
  RealtimeNodeDrag,
  RealtimeNodeScale,
} from "../models/interactionModels";
import { BoardSwitcher } from "./BoardSwitcher";
import { ImageBlock } from "./ImageBlock";
import { TextBlock } from "./TextBlock";

const IMAGE_ACCEPT =
  "image/png,image/jpeg,image/jpg,image/webp,image/gif,image/bmp,image/svg+xml,image/avif";

export function Workspace({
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
}) {
  const appRef = useRef(null);
  const imageInputRef = useRef(null);
  const clipboard = useRef([]);
  const boardDrag = useRef(new PointerDrag());
  const nodeDrag = useRef(new RealtimeNodeDrag());
  const nodeScale = useRef(new RealtimeNodeScale());
  const blockElements = useRef(new Map());

  const [boardDragging, setBoardDragging] = useState(false);
  const [layerMenu, setLayerMenu] = useState(null);
  const [createMenu, setCreateMenu] = useState(null);
  const [camera, setCamera] = useState({
    offset: activeBoard?.offset ?? { x: 0, y: 0 },
    zoom: activeBoard?.zoom ?? 1,
  });
  const cameraRef = useRef(camera);
  const cameraSave = useRef(null);

  useEffect(() => {
    const nextCamera = {
      offset: activeBoard?.offset ?? { x: 0, y: 0 },
      zoom: activeBoard?.zoom ?? 1,
    };

    cameraRef.current = nextCamera;
    setTimeout(() => {
      setCamera(nextCamera);
    }, 0);
  }, [activeBoard?.id, activeBoard?.offset, activeBoard?.zoom]);

  useEffect(() => {
    return () => {
      if (cameraSave.current) {
        clearTimeout(cameraSave.current);
      }
    };
  }, []);

  const commitCamera = useCallback(
    (nextCamera) => {
      if (cameraSave.current) {
        clearTimeout(cameraSave.current);
      }

      updateCamera(nextCamera);
    },
    [updateCamera]
  );

  const commitCameraSoon = useCallback(
    (nextCamera) => {
      if (cameraSave.current) {
        clearTimeout(cameraSave.current);
      }

      cameraSave.current = setTimeout(() => {
        updateCamera(nextCamera);
      }, 180);
    },
    [updateCamera]
  );

  const offset = useMemo(() => camera.offset, [camera.offset]);
  const zoom = camera.zoom;

  const zoomAtScreenPoint = useCallback(
    (factor, screenX, screenY) => {
      const nextZoom = clampZoom(zoom * factor);
      const worldX = (screenX - offset.x) / zoom;
      const worldY = (screenY - offset.y) / zoom;
      const nextCamera = {
        offset: {
          x: screenX - worldX * nextZoom,
          y: screenY - worldY * nextZoom,
        },
        zoom: nextZoom,
      };

      cameraRef.current = nextCamera;
      setCamera(nextCamera);
      commitCameraSoon(nextCamera);
    },
    [commitCameraSoon, offset, setCamera, zoom]
  );

  const zoomToScreenPoint = useCallback(
    (nextZoom, screenX, screenY) => {
      const clampedZoom = clampZoom(nextZoom);
      const worldX = (screenX - offset.x) / zoom;
      const worldY = (screenY - offset.y) / zoom;
      const nextCamera = {
        offset: {
          x: screenX - worldX * clampedZoom,
          y: screenY - worldY * clampedZoom,
        },
        zoom: clampedZoom,
      };

      cameraRef.current = nextCamera;
      setCamera(nextCamera);
      commitCameraSoon(nextCamera);
    },
    [commitCameraSoon, offset, setCamera, zoom]
  );

  useEffect(() => {
    appRef.current?.focus();
  }, []);

  useEffect(() => {
    const appElement = appRef.current;

    function handleNativeWheel(e) {
      if (!appElement?.contains(e.target) || !e.ctrlKey) return;

      e.preventDefault();
      zoomAtScreenPoint(Math.exp(-e.deltaY * 0.001), e.clientX, e.clientY);
    }

    function handleNativeKeyDown(e) {
      const key = e.key.toLowerCase();
      const isBrowserZoomKey =
        (e.ctrlKey || e.metaKey) &&
        (key === "+" || key === "=" || key === "-" || key === "_" || key === "0");

      if (!isBrowserZoomKey) return;

      e.preventDefault();

      if (key === "0") {
        const nextCamera = { offset, zoom: 1 };
        cameraRef.current = nextCamera;
        setCamera(nextCamera);
        commitCamera(nextCamera);
        return;
      }

      zoomAtScreenPoint(
        key === "-" || key === "_" ? 0.85 : 1.15,
        window.innerWidth / 2,
        window.innerHeight / 2
      );
    }

    appElement?.addEventListener("wheel", handleNativeWheel, {
      passive: false,
    });
    window.addEventListener("keydown", handleNativeKeyDown, true);

    return () => {
      appElement?.removeEventListener("wheel", handleNativeWheel);
      window.removeEventListener("keydown", handleNativeKeyDown, true);
    };
  }, [commitCamera, offset, zoom, zoomAtScreenPoint]);

  function boardPointFromEvent(e) {
    return {
      x: (e.clientX - offset.x) / zoom,
      y: (e.clientY - offset.y) / zoom,
    };
  }

  function handleKeyDown(e) {
    const isCtrl = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    if (e.target.isContentEditable) return;

    if (isCtrl && key === "a") {
      e.preventDefault();
      selectAll();
      setLayerMenu(null);
      setCreateMenu(null);
      return;
    }

    if (isCtrl && key === "z" && !e.shiftKey) {
      e.preventDefault();
      undo();
      setLayerMenu(null);
      setCreateMenu(null);
      return;
    }

    if (e.key === "Escape") {
      clearSelection();
      setLayerMenu(null);
      setCreateMenu(null);
      return;
    }

    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      deleteSelected();
      setLayerMenu(null);
      setCreateMenu(null);
      return;
    }

    if (key === "e") {
      e.preventDefault();
      centerViewOnNodes();
      setLayerMenu(null);
      setCreateMenu(null);
      return;
    }

    if (key === "-" || key === "_") {
      e.preventDefault();
      zoomAtScreenPoint(0.85, window.innerWidth / 2, window.innerHeight / 2);
      return;
    }

    if (key === "=" || key === "+") {
      e.preventDefault();
      zoomAtScreenPoint(1.15, window.innerWidth / 2, window.innerHeight / 2);
      return;
    }

    if (key === "0") {
      e.preventDefault();
      const nextCamera = { offset, zoom: 1 };
      cameraRef.current = nextCamera;
      setCamera(nextCamera);
      commitCamera(nextCamera);
      return;
    }

    if (isCtrl && key === "c") {
      e.preventDefault();
      clipboard.current = copySelected();
      return;
    }

    if (isCtrl && key === "v") {
      e.preventDefault();
      pasteCopied(clipboard.current);
      setLayerMenu(null);
      setCreateMenu(null);
    }
  }

  function handleBoardPointerDown(e) {
    appRef.current?.focus();

    if (e.button !== 0) return;

    clearSelection();
    setLayerMenu(null);
    setCreateMenu(null);
    boardDrag.current.start({ x: e.clientX, y: e.clientY });
    setBoardDragging(true);
  }

  function handleBoardPointerMove(e) {
    const delta = boardDrag.current.move({ x: e.clientX, y: e.clientY });

    if (!delta) return;

    const current = cameraRef.current;
    const nextCamera = {
      ...current,
      offset: {
        x: current.offset.x + delta.dx,
        y: current.offset.y + delta.dy,
      },
    };

    cameraRef.current = nextCamera;
    setCamera(nextCamera);
  }

  function handleBoardPointerUp() {
    boardDrag.current.stop();
    setBoardDragging(false);
    commitCamera(cameraRef.current);
  }

  function centerViewOnNodes() {
    const focusBlocks =
      selectedIds.length > 0
        ? blocks.filter((block) => selectedIds.includes(block.id))
        : blocks;

    if (focusBlocks.length === 0) return;

    const bounds = focusBlocks.reduce((box, block) => {
      const element = blockElements.current.get(block.id);
      const rect = element?.getBoundingClientRect();
      const width = (rect?.width ?? 0) / zoom;
      const height = (rect?.height ?? 0) / zoom;
      const left = block.x;
      const top = block.y;
      const right = left + width;
      const bottom = top + height;

      return {
        left: Math.min(box.left, left),
        top: Math.min(box.top, top),
        right: Math.max(box.right, right),
        bottom: Math.max(box.bottom, bottom),
      };
    }, {
      left: Infinity,
      top: Infinity,
      right: -Infinity,
      bottom: -Infinity,
    });

    const targetZoom = zoom;
    const center = {
      x: (bounds.left + bounds.right) / 2,
      y: (bounds.top + bounds.bottom) / 2,
    };

    const nextCamera = {
      offset: {
        x: window.innerWidth / 2 - center.x * targetZoom,
        y: window.innerHeight / 2 - center.y * targetZoom,
      },
      zoom: targetZoom,
    };

    cameraRef.current = nextCamera;
    setCamera(nextCamera);
    commitCamera(nextCamera);
  }

  function handleWheel(e) {
    e.preventDefault();

    const factor = Math.exp(-e.deltaY * 0.001);
    zoomAtScreenPoint(factor, e.clientX, e.clientY);
  }

  function registerBlockElement(id, element) {
    if (element) {
      blockElements.current.set(id, element);
    } else {
      blockElements.current.delete(id);
    }
  }

  function startNodeDrag(e, block) {
    appRef.current?.focus();

    if (e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();

    if (e.shiftKey) {
      selectBlock(block.id, true);
      setLayerMenu(null);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);

    const movingIds = selectedIds.includes(block.id)
      ? selectedIds
      : [block.id];
    const movingIdSet = new Set(movingIds);
    const items = blocks
      .filter((item) => movingIdSet.has(item.id))
      .map((item) => ({
        id: item.id,
        x: item.x,
        y: item.y,
        scale: item.scale ?? 1,
        zoom,
        element: blockElements.current.get(item.id),
      }))
      .filter((item) => item.element);

    selectBlock(block.id);
    setLayerMenu(null);
    nodeDrag.current.start({
      pointerId: e.pointerId,
      point: { x: e.clientX, y: e.clientY },
      items,
    });
  }

  function moveNodeDrag(e) {
    if (
      nodeDrag.current.move(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
      })
    ) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  function finishNodeDrag(e) {
    const result = nodeDrag.current.stop(e.pointerId);

    if (!result) return;

    e.preventDefault();
    e.stopPropagation();

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (result.dx === 0 && result.dy === 0) return;

    moveBlocks(result.ids, result.dx / zoom, result.dy / zoom);
  }

  function cancelNodeDrag(e) {
    const result = nodeDrag.current.cancel();

    if (!result) return;

    e.stopPropagation();

    if (result.dx === 0 && result.dy === 0) return;

    moveBlocks(result.ids, result.dx / zoom, result.dy / zoom);
  }

  function scalingItemsFor(block) {
    const scalingIds = selectedIds.includes(block.id)
      ? selectedIds
      : [block.id];
    const scalingIdSet = new Set(scalingIds);

    return blocks
      .filter((item) => scalingIdSet.has(item.id))
      .map((item) => {
        const element = blockElements.current.get(item.id);
        const rect = element?.getBoundingClientRect();

        return {
          id: item.id,
          x: item.x,
          y: item.y,
          scale: item.scale ?? 1,
          width: (rect?.width || 1) / zoom,
          height: (rect?.height || 1) / zoom,
          element,
        };
      })
      .filter((item) => item.element);
  }

  function startNodeScale(e, block) {
    appRef.current?.focus();

    if (e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    selectBlock(block.id);
    setLayerMenu(null);
    nodeScale.current.start({
      pointerId: e.pointerId,
      point: { x: e.clientX, y: e.clientY },
      items: scalingItemsFor(block),
    });
  }

  function moveNodeScale(e) {
    if (
      nodeScale.current.move(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
      })
    ) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  function finishNodeScale(e) {
    const result = nodeScale.current.stop(e.pointerId);

    if (!result) return;

    e.preventDefault();
    e.stopPropagation();

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (result.scaleFactor === 1) return;

    scaleBlocks(result.ids, result.scaleFactor);
  }

  function cancelNodeScale(e) {
    const result = nodeScale.current.cancel();

    if (!result) return;

    e.stopPropagation();

    if (result.scaleFactor === 1) return;

    scaleBlocks(result.ids, result.scaleFactor);
  }

  async function handleDrop(e) {
    e.preventDefault();
    setCreateMenu(null);

    const files = [...e.dataTransfer.files];
    const point = boardPointFromEvent(e);

    files.forEach(async (file) => {
      if (!file.type.startsWith("image/")) return;

      const imageData = await readImageFile(file);
      createImage(imageData, point);
    });
  }

  function handleContextMenu(e) {
    e.preventDefault();
    e.stopPropagation();

    setCreateMenu({
      x: e.clientX,
      y: e.clientY,
      point: boardPointFromEvent(e),
    });
    setLayerMenu(null);
  }

  function insertTextFromCreateMenu() {
    if (!createMenu) return;

    createText(createMenu.point);
    setCreateMenu(null);
  }

  function pickImageFromCreateMenu() {
    imageInputRef.current?.click();
  }

  async function handleImageInputChange(e) {
    const files = [...e.currentTarget.files].filter((file) =>
      file.type.startsWith("image/")
    );
    const point = createMenu?.point;

    e.currentTarget.value = "";
    setCreateMenu(null);

    if (!point || files.length === 0) return;

    await Promise.all(
      files.map(async (file, index) => {
        const imageData = await readImageFile(file);
        createImage(imageData, {
          x: point.x + index * 28,
          y: point.y + index * 28,
        });
      })
    );
  }

  function openLayerMenu(e, block) {
    e.preventDefault();
    e.stopPropagation();

    const nextSelectedIds = selectedIds.includes(block.id)
      ? selectedIds
      : [block.id];

    if (nextSelectedIds.length === 1 && nextSelectedIds[0] !== selectedIds[0]) {
      selectBlockOnly(block.id);
    }

    setLayerMenu({
      x: e.clientX,
      y: e.clientY,
    });
    setCreateMenu(null);
  }

  function moveSelectedLayer(action) {
    moveLayer(action);
    setLayerMenu(null);
  }

  if (!ready) {
    return <div style={{ width: "100vw", height: "100vh", background: "#111" }} />;
  }

  return (
    <div
      ref={appRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={() => {
        setLayerMenu(null);
        setCreateMenu(null);
      }}
      onPointerMove={handleBoardPointerMove}
      onPointerUp={handleBoardPointerUp}
      onPointerCancel={handleBoardPointerUp}
      onWheel={handleWheel}
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
      style={{
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
        background: "#111",
        cursor: boardDragging ? "grabbing" : "grab",
        outline: "none",
      }}
    >
      <input
        ref={imageInputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        multiple
        onChange={handleImageInputChange}
        style={{ display: "none" }}
      />

      <div
        onPointerDown={handleBoardPointerDown}
        onContextMenu={handleContextMenu}
        style={{
          width: "4000px",
          height: "4000px",
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
          transformOrigin: "top left",
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 200,
            top: 200,
            color: "rgba(255,255,255,0.75)",
            fontSize: "28px",
            letterSpacing: "0.18em",
            fontFamily: "sans-serif",
            userSelect: "none",
          }}
        >
          GALBOARD
        </div>

        {blocks.map((block) => {
          const selected = selectedIds.includes(block.id);
          const commonProps = {
            block,
            selected,
            registerBlockElement,
            startNodeDrag,
            moveNodeDrag,
            finishNodeDrag,
            cancelNodeDrag,
            startNodeScale,
            moveNodeScale,
            finishNodeScale,
            cancelNodeScale,
            openLayerMenu,
          };

          if (block.type === "image") {
            return <ImageBlock key={block.id} {...commonProps} />;
          }

          if (block.type === "text") {
            return (
              <TextBlock
                key={block.id}
                {...commonProps}
                updateText={updateText}
              />
            );
          }

          return null;
        })}
      </div>

      <BoardSwitcher
        boards={boards}
        activeBoardId={activeBoard?.id}
        switchBoard={switchBoard}
        createBoard={createBoard}
        deleteBoard={deleteBoard}
        renameBoard={renameBoard}
      />

      {layerMenu && selectedIds.length > 0 && (
        <LayerMenu position={layerMenu} moveSelectedLayer={moveSelectedLayer} />
      )}

      {createMenu && (
        <CreateMenu
          position={createMenu}
          insertText={insertTextFromCreateMenu}
          pickImage={pickImageFromCreateMenu}
        />
      )}

      {warning && <FloatingWarning message={warning} />}
      <ZoomReadout
        zoom={zoom}
        zoomTo={(nextZoom) =>
          zoomToScreenPoint(
            nextZoom,
            window.innerWidth / 2,
            window.innerHeight / 2
          )
        }
        resetZoom={() => {
          const nextCamera = { offset, zoom: 1 };
          cameraRef.current = nextCamera;
          setCamera(nextCamera);
          commitCamera(nextCamera);
        }}
      />
    </div>
  );
}

function ZoomReadout({ zoom, zoomTo, resetZoom }) {
  const scrub = useRef(null);

  function handlePointerDown(e) {
    e.preventDefault();
    e.stopPropagation();

    e.currentTarget.setPointerCapture(e.pointerId);
    scrub.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startZoom: zoom,
    };
  }

  function handlePointerMove(e) {
    if (!scrub.current || scrub.current.pointerId !== e.pointerId) return;

    e.preventDefault();
    e.stopPropagation();

    const dx = e.clientX - scrub.current.startX;
    zoomTo(scrub.current.startZoom * Math.exp(dx * 0.012));
  }

  function handlePointerUp(e) {
    if (!scrub.current || scrub.current.pointerId !== e.pointerId) return;

    e.preventDefault();
    e.stopPropagation();

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    scrub.current = null;
  }

  return (
    <button
      type="button"
      title="Drag left or right to zoom. Double-click to reset."
      onDoubleClick={resetZoom}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        position: "fixed",
        right: 16,
        top: 44,
        minWidth: "58px",
        height: "30px",
        padding: "0 10px",
        color: "rgba(255,255,255,0.62)",
        background: "rgba(20,20,20,0.72)",
        border: "1px solid rgba(255,255,255,0.12)",
        borderRadius: "8px",
        fontSize: "12px",
        fontFamily: "sans-serif",
        cursor: "ew-resize",
        userSelect: "none",
        touchAction: "none",
        zIndex: 20,
      }}
    >
      {Math.round(zoom * 100)}%
    </button>
  );
}

function clampZoom(value) {
  return Math.min(16, Math.max(0.03, value));
}

function CreateMenu({ position, insertText, pickImage }) {
  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: "fixed",
        left: position.x,
        top: position.y,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "4px",
        padding: "6px",
        background: "rgba(20,20,20,0.88)",
        border: "1px solid rgba(255,255,255,0.16)",
        borderRadius: "8px",
        boxShadow: "0 10px 32px rgba(0,0,0,0.28)",
        backdropFilter: "blur(8px)",
        zIndex: 20,
      }}
    >
      <MenuButton label="Text node" onClick={insertText} />
      <MenuButton label="Image" onClick={pickImage} />
    </div>
  );
}

function LayerMenu({ position, moveSelectedLayer }) {
  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: "fixed",
        left: position.x,
        top: position.y,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "4px",
        padding: "6px",
        background: "rgba(20,20,20,0.86)",
        border: "1px solid rgba(255,255,255,0.16)",
        borderRadius: "8px",
        boxShadow: "0 10px 32px rgba(0,0,0,0.28)",
        backdropFilter: "blur(8px)",
        zIndex: 20,
      }}
    >
      <MenuButton label="To front" onClick={() => moveSelectedLayer("front")} />
      <MenuButton label="Front" onClick={() => moveSelectedLayer("forward")} />
      <MenuButton label="Back" onClick={() => moveSelectedLayer("backward")} />
      <MenuButton label="To back" onClick={() => moveSelectedLayer("back")} />
    </div>
  );
}

function MenuButton({ label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        width: "96px",
        height: "30px",
        padding: "0 10px",
        color: "rgba(255,255,255,0.88)",
        background: "rgba(255,255,255,0.08)",
        border: "1px solid rgba(255,255,255,0.13)",
        borderRadius: "6px",
        fontSize: "12px",
        fontFamily: "sans-serif",
        cursor: "pointer",
        textAlign: "left",
      }}
    >
      {label}
    </button>
  );
}

function FloatingWarning({ message }) {
  return (
    <div
      style={{
        position: "fixed",
        right: 16,
        bottom: 16,
        maxWidth: "280px",
        padding: "10px 12px",
        color: "rgba(255,255,255,0.9)",
        background: "rgba(48,32,32,0.92)",
        border: "1px solid rgba(255,160,140,0.35)",
        borderRadius: "8px",
        fontSize: "13px",
        fontFamily: "sans-serif",
        lineHeight: "1.35",
        pointerEvents: "none",
        zIndex: 10,
      }}
    >
      {message}
    </div>
  );
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
