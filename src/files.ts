// Writes a file the reader keeps: the browser downloads it, the Android app asks where to put it.
export type SaveFile = (name: string, text: string, type: string) => Promise<void>;

export const downloadFile: SaveFile = async (name, text, type) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href));
};
