// The camera and the movement of a phone, for AR. The picture is only shown. It is never saved or sent.

export async function openCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) return { error: 'AR needs a secure address. Open the website with https, or on the computer that it runs on.' }
  // An iPhone asks for the movement first, and only right after a tap.
  try { await window.DeviceOrientationEvent?.requestPermission?.() } catch { /* AR still works by dragging */ }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
    video.srcObject = stream
    await video.play()
    return { close: () => { stream.getTracks().forEach((track) => track.stop()); video.srcObject = null } }
  } catch (error) {
    return {
      error: error.name === 'NotAllowedError' ? 'The camera is blocked. Allow it in your browser, then try again.' : 'The camera did not start. Is another app using it?',
    }
  }
}

// onTurn gets the direction of the phone. A computer never calls it.
export function watchPhone(onTurn) {
  const listen = ({ alpha, beta, gamma }) => {
    if (alpha === null || beta === null) return
    onTurn({ alpha, beta, gamma, screen: window.screen.orientation?.angle ?? window.orientation ?? 0 })
  }
  window.addEventListener('deviceorientation', listen)
  return () => window.removeEventListener('deviceorientation', listen)
}
