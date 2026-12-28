export function sortBlocks(blocks) {
  return [...blocks].sort(
    (a, b) => (a.layer ?? a.createdAt) - (b.layer ?? b.createdAt)
  );
}

export function selectAllBlocks(blocks) {
  return blocks.map((block) => block.id);
}

export function toggleSelection(selectedIds, id) {
  return selectedIds.includes(id)
    ? selectedIds.filter((selectedId) => selectedId !== id)
    : [...selectedIds, id];
}

export function selectOneOrKeepGroup(selectedIds, id) {
  return selectedIds.includes(id) ? selectedIds : [id];
}

export function copySelectedBlocks(blocks, selectedIds) {
  return blocks.filter((block) => selectedIds.includes(block.id));
}

export function createTextBlock(boardId, point, layer) {
  const now = Date.now();

  return {
    id: crypto.randomUUID(),
    boardId,
    type: "text",
    x: point.x,
    y: point.y,
    text: "text",
    width: 52,
    height: 38,
    scale: 1,
    layer,
    createdAt: now,
    updatedAt: now,
  };
}

export function createImageBlock(boardId, imageData, point, layer) {
  const now = Date.now();

  return {
    id: crypto.randomUUID(),
    boardId,
    type: "image",
    x: point.x,
    y: point.y,
    imageData,
    scale: 1,
    layer,
    createdAt: now,
    updatedAt: now,
  };
}

export function pasteBlocks(blocks, boardId, layerStart) {
  const now = Date.now();

  return blocks.map((block, index) => ({
    ...block,
    id: crypto.randomUUID(),
    boardId,
    x: block.x + 40,
    y: block.y + 40,
    scale: block.scale ?? 1,
    layer: layerStart + index,
    createdAt: now + index,
    updatedAt: now + index,
  }));
}

export function moveBlocksByIds(blocks, movingIds, dx, dy) {
  return blocks.map((block) =>
    movingIds.includes(block.id)
      ? {
          ...block,
          x: block.x + dx,
          y: block.y + dy,
          updatedAt: Date.now(),
        }
      : block
  );
}

export function scaleBlocksByIds(blocks, scalingIds, scaleFactor) {
  return blocks.map((block) =>
    scalingIds.includes(block.id)
      ? {
          ...block,
          scale: clampScale((block.scale ?? 1) * scaleFactor),
          updatedAt: Date.now(),
        }
      : block
  );
}

export function updateTextBlock(blocks, id, text, size) {
  return blocks.map((block) =>
    block.id === id
      ? {
          ...block,
          text,
          width: size?.width ?? block.width,
          height: size?.height ?? block.height,
          updatedAt: Date.now(),
        }
      : block
  );
}

export function layerForward(blocks, selectedIds) {
  const selected = new Set(selectedIds);
  const ordered = sortBlocks(blocks);

  for (let index = ordered.length - 2; index >= 0; index -= 1) {
    const currentSelected = selected.has(ordered[index].id);
    const nextSelected = selected.has(ordered[index + 1].id);

    if (currentSelected && !nextSelected) {
      [ordered[index], ordered[index + 1]] = [
        ordered[index + 1],
        ordered[index],
      ];
    }
  }

  return relayer(ordered);
}

export function layerBackward(blocks, selectedIds) {
  const selected = new Set(selectedIds);
  const ordered = sortBlocks(blocks);

  for (let index = 1; index < ordered.length; index += 1) {
    const currentSelected = selected.has(ordered[index].id);
    const previousSelected = selected.has(ordered[index - 1].id);

    if (currentSelected && !previousSelected) {
      [ordered[index], ordered[index - 1]] = [
        ordered[index - 1],
        ordered[index],
      ];
    }
  }

  return relayer(ordered);
}

export function layerToFront(blocks, selectedIds) {
  const selected = new Set(selectedIds);
  const ordered = sortBlocks(blocks);

  return relayer([
    ...ordered.filter((block) => !selected.has(block.id)),
    ...ordered.filter((block) => selected.has(block.id)),
  ]);
}

export function layerToBack(blocks, selectedIds) {
  const selected = new Set(selectedIds);
  const ordered = sortBlocks(blocks);

  return relayer([
    ...ordered.filter((block) => selected.has(block.id)),
    ...ordered.filter((block) => !selected.has(block.id)),
  ]);
}

export function nextLayer(blocks) {
  return blocks.reduce(
    (highest, block) => Math.max(highest, block.layer ?? 0),
    0
  ) + 1;
}

export function clampScale(scale) {
  return Math.min(4, Math.max(0.2, scale));
}

function relayer(blocks) {
  const now = Date.now();

  return blocks.map((block, index) => ({
    ...block,
    layer: index + 1,
    updatedAt: now,
  }));
}
