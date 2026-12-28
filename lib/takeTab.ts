export async function takeTab() {
  if (!navigator.mediaDevices?.getDisplayMedia) throw Error('이 브라우저에서는 캡처 파일을 선택해 주세요.');
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { displaySurface: 'browser' },
    audio: false,
  });
  const video = document.createElement('video');
  try {
    if (stream.getVideoTracks()[0]?.getSettings().displaySurface !== 'browser')
      throw Error('화면 전체 대신 홈페이지 탭 하나를 선택하세요. 탭 선택이 없으면 파일을 이용해 주세요.');
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await Promise.race([
      video.play(),
      new Promise((_, reject) =>
        setTimeout(() => reject(Error('탭을 읽지 못했습니다. 캡처 파일을 선택하세요.')), 6000)
      ),
    ]);
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1800 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
    const file = await new Promise<File>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(new File([blob], 'capture.jpg', { type: blob.type }))
            : reject(Error('다시 캡처해 주세요.')),
        'image/jpeg',
        0.93
      )
    );
    return file;
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  }
}
