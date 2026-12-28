import { useRef, useState } from "react";

export function BoardSwitcher({
  boards,
  activeBoardId,
  switchBoard,
  createBoard,
  deleteBoard,
  renameBoard,
}) {
  const [editingId, setEditingId] = useState(null);
  const [draftName, setDraftName] = useState("");
  const tabsRef = useRef(null);

  function startRename(board) {
    setEditingId(board.id);
    setDraftName(board.name);
  }

  function finishRename() {
    if (editingId) {
      renameBoard(editingId, draftName);
    }

    setEditingId(null);
    setDraftName("");
  }

  function scrollTabs(direction) {
    tabsRef.current?.scrollBy({
      left: direction * 240,
      behavior: "smooth",
    });
  }

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: "fixed",
        left: 16,
        top: 44,
        display: "flex",
        gap: "6px",
        padding: "6px",
        maxWidth: "calc(100vw - 32px)",
        background: "rgba(20,20,20,0.86)",
        border: "1px solid rgba(255,255,255,0.16)",
        borderRadius: "8px",
        boxShadow: "0 10px 32px rgba(0,0,0,0.28)",
        backdropFilter: "blur(8px)",
        zIndex: 20,
      }}
    >
      <button
        type="button"
        title="Scroll boards left"
        onClick={() => scrollTabs(-1)}
        style={navButtonStyle}
      >
        ‹
      </button>

      <div
        ref={tabsRef}
        onWheel={(e) => {
          if (tabsRef.current) {
            tabsRef.current.scrollLeft += e.deltaY + e.deltaX;
          }
        }}
        style={{
          display: "flex",
          gap: "6px",
          minWidth: 0,
          maxWidth: "min(760px, calc(100vw - 184px))",
          overflowX: "auto",
          overflowY: "hidden",
          scrollbarWidth: "none",
        }}
      >
        {boards.map((board) =>
          editingId === board.id ? (
            <input
              key={board.id}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={finishRename}
              onKeyDown={(e) => {
                e.stopPropagation();

                if (e.key === "Enter") {
                  e.currentTarget.blur();
                }

                if (e.key === "Escape") {
                  setEditingId(null);
                  setDraftName("");
                }
              }}
              autoFocus
              style={{
                flex: "0 0 auto",
                width: "96px",
                height: "28px",
                padding: "0 10px",
                color: "rgba(255,255,255,0.92)",
                background: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.32)",
                borderRadius: "6px",
                fontSize: "12px",
                fontFamily: "sans-serif",
                outline: "none",
              }}
            />
          ) : (
            <button
              key={board.id}
              type="button"
              title="Double-click to rename"
              onClick={() => switchBoard(board.id)}
              onDoubleClick={() => startRename(board)}
              style={{
                flex: "0 0 auto",
                maxWidth: "160px",
                height: "28px",
                padding: "0 10px",
                overflow: "hidden",
                color:
                  board.id === activeBoardId
                    ? "rgba(17,17,17,0.95)"
                    : "rgba(255,255,255,0.82)",
                background:
                  board.id === activeBoardId
                    ? "rgba(255,255,255,0.88)"
                    : "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.13)",
                borderRadius: "6px",
                fontSize: "12px",
                fontFamily: "sans-serif",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                cursor: "pointer",
              }}
            >
              {board.name}
            </button>
          )
        )}
      </div>

      <button
        type="button"
        title="Scroll boards right"
        onClick={() => scrollTabs(1)}
        style={navButtonStyle}
      >
        ›
      </button>

      <button
        type="button"
        title="Create board"
        onClick={createBoard}
        style={{
          width: "28px",
          height: "28px",
          color: "rgba(255,255,255,0.86)",
          background: "rgba(255,255,255,0.08)",
          border: "1px solid rgba(255,255,255,0.13)",
          borderRadius: "6px",
          fontSize: "16px",
          lineHeight: "1",
          cursor: "pointer",
        }}
      >
        +
      </button>

      <button
        type="button"
        title="Delete selected board"
        onClick={() => deleteBoard(activeBoardId)}
        style={{
          width: "28px",
          height: "28px",
          color: "rgba(255,255,255,0.72)",
          background: "rgba(255,255,255,0.08)",
          border: "1px solid rgba(255,255,255,0.13)",
          borderRadius: "6px",
          fontSize: "16px",
          lineHeight: "1",
          cursor: "pointer",
        }}
      >
        -
      </button>
    </div>
  );
}

const navButtonStyle = {
  width: "28px",
  height: "28px",
  color: "rgba(255,255,255,0.74)",
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "6px",
  fontSize: "18px",
  lineHeight: "1",
  cursor: "pointer",
};
