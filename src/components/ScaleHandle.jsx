export function ScaleHandle({
  block,
  startNodeScale,
  moveNodeScale,
  finishNodeScale,
  cancelNodeScale,
}) {
  return (
    <div
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        startNodeScale(e, block);
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        moveNodeScale(e);
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        finishNodeScale(e);
      }}
      onPointerCancel={(e) => {
        e.stopPropagation();
        cancelNodeScale(e);
      }}
      style={{
        position: "absolute",
        right: "-9px",
        bottom: "-9px",
        width: "16px",
        height: "16px",
        borderRadius: "50%",
        background: "rgba(255,255,255,0.92)",
        border: "2px solid rgba(17,17,17,0.9)",
        boxShadow: "0 2px 10px rgba(0,0,0,0.35)",
        cursor: "nwse-resize",
        touchAction: "none",
        pointerEvents: "auto",
        zIndex: 4,
      }}
    />
  );
}
