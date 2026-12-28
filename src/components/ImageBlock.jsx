import { ScaleHandle } from "./ScaleHandle";

export function ImageBlock({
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
}) {
  return (
    <div
      ref={(element) => registerBlockElement(block.id, element)}
      onPointerDown={(e) => startNodeDrag(e, block)}
      onPointerMove={moveNodeDrag}
      onPointerUp={finishNodeDrag}
      onPointerCancel={cancelNodeDrag}
      onContextMenu={(e) => openLayerMenu(e, block)}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        transform: blockTransform(block),
        transformOrigin: "top left",
        lineHeight: 0,
        userSelect: "none",
        touchAction: "none",
        cursor: "move",
        pointerEvents: "auto",
        willChange: selected ? "transform" : "auto",
      }}
    >
      <img
        src={block.imageData}
        alt=""
        decoding="async"
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        style={{
          display: "block",
          width: `${block.width ?? 220}px`,
          height: block.height ? `${block.height}px` : "auto",
          borderRadius: "8px",
          userSelect: "none",
          pointerEvents: "none",
          WebkitUserDrag: "none",
          outline: selected
            ? "2px solid rgba(255,255,255,0.75)"
            : "1px solid rgba(255,255,255,0.08)",
          boxShadow: selected
            ? "0 0 24px rgba(255,255,255,0.18)"
            : "none",
        }}
      />

      {selected && (
        <ScaleHandle
          block={block}
          startNodeScale={startNodeScale}
          moveNodeScale={moveNodeScale}
          finishNodeScale={finishNodeScale}
          cancelNodeScale={cancelNodeScale}
        />
      )}
    </div>
  );
}

function blockTransform(block) {
  return `translate3d(${block.x}px, ${block.y}px, 0) scale(${
    block.scale ?? 1
  })`;
}
