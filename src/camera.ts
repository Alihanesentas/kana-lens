export type Camera = { shoot: () => Promise<Blob>; stop: () => void };
export type OpenCamera = (video: HTMLVideoElement) => Promise<Camera>;

// Shows the back camera of a phone, or the webcam of a computer.
export const deviceCamera: OpenCamera = async (video) => {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
  });
  const stop = () => stream.getTracks().forEach((track) => track.stop());
  try {
    video.srcObject = stream;
    await video.play();
  } catch (error) {
    stop();
    throw error;
  }

  const shoot = () =>
    new Promise<Blob>((resolve, reject) => {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d")!.drawImage(video, 0, 0);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/jpeg", 0.92);
    });
  return { shoot, stop };
};
