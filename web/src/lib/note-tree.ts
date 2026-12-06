export interface NoteTreeFolder<T> {
  kind: "folder";
  /** Level-relative POSIX path of the folder, e.g. `1. n4语法复习`. */
  path: string;
  label: string;
  count: number;
  children: NoteTreeNode<T>[];
}
export type NoteTreeNode<T> = { kind: "note"; note: T } | NoteTreeFolder<T>;

export function noteBasename(filename: string) {
  return filename.slice(filename.lastIndexOf("/") + 1);
}

export function noteFolder(filename: string) {
  const index = filename.lastIndexOf("/");
  return index < 0 ? "" : filename.slice(0, index);
}

export function folderLabel(segment: string) {
  return segment.replace(/^\d+(?:\.\d+)*[.、\s]\s*/, "") || segment;
}

/** Groups notes by the folders in their level-relative `filename`, keeping the incoming order. */
export function buildNoteTree<T extends { filename: string }>(notes: T[]): NoteTreeNode<T>[] {
  const root: NoteTreeNode<T>[] = [];
  const folders = new Map<string, NoteTreeFolder<T>>();
  for (const note of notes) {
    let siblings = root;
    let folderPath = "";
    for (const segment of note.filename.split("/").slice(0, -1)) {
      folderPath = folderPath ? `${folderPath}/${segment}` : segment;
      let folder = folders.get(folderPath);
      if (!folder) {
        folder = { kind: "folder", path: folderPath, count: 0, children: [], label: folderLabel(segment) };
        folders.set(folderPath, folder);
        siblings.push(folder);
      }
      folder.count += 1;
      siblings = folder.children;
    }
    siblings.push({ kind: "note", note });
  }
  return root;
}
