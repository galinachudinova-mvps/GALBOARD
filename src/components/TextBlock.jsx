import { useRef, useState } from "react";
import { ScaleHandle } from "./ScaleHandle";

const TEXT_MIN_WIDTH = 52;
const TEXT_DEFAULT_WIDTH = 52;
const TEXT_MIN_HEIGHT = 38;
const TEXT_DEFAULT_HEIGHT = 38;
const TEXT_FONT = 'Consolas, "Cascadia Mono", "Courier New", monospace';
const TEXT_FONT_SIZE = 14;
const TEXT_LINE_HEIGHT = 20;
const TEXT_HORIZONTAL_PADDING = 20;
const TEXT_VERTICAL_PADDING = 18;
const TEXT_COLUMN_WIDTH = 8.5;
const TEXT_TAB_SIZE = 4;

export function TextBlock({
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
  updateText,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(block.text ?? "text");
  const editorRef = useRef(null);
  const lastClick = useRef({ time: 0, x: 0, y: 0 });

  function enterEditing() {
    setDraft(block.text ?? "text");
    setEditing(true);

    setTimeout(() => {
      const editor = editorRef.current;

      if (!editor) return;

      editor.focus();
      fitEditorToContent(editor);
      editor.select();
    }, 0);
  }

  function handlePointerDown(e) {
    if (e.button !== 0) return;

    e.stopPropagation();

    if (editing) return;

    const now = Date.now();
    const clickDistance = Math.hypot(
      e.clientX - lastClick.current.x,
      e.clientY - lastClick.current.y
    );
    const isDoubleClick =
      now - lastClick.current.time < 360 && clickDistance < 8;

    lastClick.current = {
      time: now,
      x: e.clientX,
      y: e.clientY,
    };

    if (isDoubleClick) {
      e.preventDefault();
      enterEditing();
      return;
    }

    startNodeDrag(e, block);
  }

  function handlePointerMove(e) {
    if (editing) return;

    moveNodeDrag(e);
  }

  function handleDoubleClick(e) {
    e.preventDefault();
    e.stopPropagation();

    enterEditing();
  }

  function handleBlur(e) {
    const value = e.currentTarget.value.trim() || "text";
    const size = measureTextNode(value);

    updateText(block.id, value, size);
    setEditing(false);
  }

  function handleKeyDown(e) {
    if (editing) {
      e.stopPropagation();
    }

    if (e.key === "Tab") {
      e.preventDefault();
      e.currentTarget.setRangeText(
        "\t",
        e.currentTarget.selectionStart,
        e.currentTarget.selectionEnd,
        "end"
      );
      setDraft(e.currentTarget.value);
      fitEditorToContent(e.currentTarget);
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      e.currentTarget.blur();
    }

    if (e.key === "Escape") {
      e.currentTarget.blur();
    }
  }

  function handleContextMenu(e) {
    if (editing) {
      e.stopPropagation();
      return;
    }

    openLayerMenu(e, block);
  }

  function handleInput(e) {
    setDraft(e.currentTarget.value);
    fitEditorToContent(e.currentTarget);
  }

  function handlePaste(e) {
    setTimeout(() => fitEditorToContent(e.currentTarget), 0);
  }

  return (
    <div
      ref={(element) => registerBlockElement(block.id, element)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishNodeDrag}
      onPointerCancel={cancelNodeDrag}
      onContextMenu={handleContextMenu}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        transform: blockTransform(block),
        transformOrigin: "top left",
        cursor: editing ? "text" : "move",
        userSelect: editing ? "text" : "none",
        touchAction: "none",
        willChange: selected ? "transform" : "auto",
      }}
    >
      {editing ? (
        <textarea
          ref={editorRef}
          value={draft}
          spellCheck={false}
          onBlur={handleBlur}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          style={textBoxStyle({ text: draft, editing, selected })}
        />
      ) : (
        <div
          onDoubleClick={handleDoubleClick}
          style={textBoxStyle({ text: block.text, editing, selected })}
        >
          {block.text}
        </div>
      )}

      {selected && !editing && (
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

function fitEditorToContent(editor) {
  const size = measureTextNode(editor.value || "text");

  editor.style.width = `${size.width}px`;
  editor.style.height = `${size.height}px`;
}

function textBoxStyle({ text, editing, selected }) {
  const measured = measureTextNode(text);

  return {
    boxSizing: "border-box",
    width: `${measured.width}px`,
    height: `${measured.height}px`,
    minWidth: `${TEXT_MIN_WIDTH}px`,
    maxWidth: "none",
    minHeight: `${TEXT_MIN_HEIGHT}px`,
    maxHeight: "none",
    padding: "8px 10px",
    color: "rgba(255,255,255,0.92)",
    background: editing
      ? "rgba(255,255,255,0.14)"
      : selected
      ? "rgba(255,255,255,0.12)"
      : "rgba(255,255,255,0.08)",
    border: editing
      ? "1px solid rgba(255,255,255,0.38)"
      : selected
      ? "1px solid rgba(255,255,255,0.55)"
      : "1px solid rgba(255,255,255,0.16)",
    borderRadius: "8px",
    fontSize: `${TEXT_FONT_SIZE}px`,
    lineHeight: `${TEXT_LINE_HEIGHT}px`,
    fontFamily: TEXT_FONT,
    outline: "none",
    cursor: "text",
    whiteSpace: "pre",
    overflowWrap: "normal",
    overflow: "visible",
    resize: "none",
    userSelect: editing ? "text" : "none",
    pointerEvents: "auto",
    backdropFilter: "blur(4px)",
    boxShadow: selected ? "0 0 18px rgba(255,255,255,0.12)" : "none",
    tabSize: TEXT_TAB_SIZE,
  };
}

function measureTextNode(text = "") {
  const lines = String(text || "text").split("\n");
  const longestLine = lines.reduce(
    (longest, line) => Math.max(longest, visualColumnCount(line)),
    0
  );

  return {
    width: Math.max(
      TEXT_MIN_WIDTH,
      Math.ceil(longestLine * TEXT_COLUMN_WIDTH + TEXT_HORIZONTAL_PADDING)
    ),
    height: Math.max(
      TEXT_MIN_HEIGHT,
      Math.ceil(lines.length * TEXT_LINE_HEIGHT + TEXT_VERTICAL_PADDING)
    ),
  };
}

function visualColumnCount(line) {
  let columns = 0;

  for (const char of line) {
    if (char === "\t") {
      columns += TEXT_TAB_SIZE - (columns % TEXT_TAB_SIZE);
    } else {
      columns += 1;
    }
  }

  return columns;
}
