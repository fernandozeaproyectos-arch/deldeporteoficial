// Cliente WHIP mínimo (RFC 9725): envía cámara y micrófono del navegador a un servidor de
// emisión por WebRTC. Sin dependencias.
export type WhipSession = { stop: () => Promise<void>; pc: RTCPeerConnection };

export async function whipPublish(url: string, stream: MediaStream): Promise<WhipSession> {
  const pc = new RTCPeerConnection({ bundlePolicy: "max-bundle" });
  for (const track of stream.getTracks())
    pc.addTransceiver(track, { direction: "sendonly", streams: [stream] });
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await iceGathered(pc, 3000);
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/sdp" },
    body: pc.localDescription!.sdp,
  });
  if (!res.ok) {
    pc.close();
    throw Error(`El servidor de emisión rechazó la conexión (${res.status})`);
  }
  const answer = await res.text();
  await pc.setRemoteDescription({ type: "answer", sdp: answer });
  const location = res.headers.get("Location");
  const resource = location ? new URL(location, url).toString() : null;
  return {
    pc,
    stop: async () => {
      pc.getSenders().forEach((s) => s.track?.stop());
      pc.close();
      if (resource) await fetch(resource, { method: "DELETE" }).catch(() => null);
    },
  };
}

function iceGathered(pc: RTCPeerConnection, maxMs: number) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise<void>((done) => {
    const t = setTimeout(done, maxMs);
    pc.addEventListener("icegatheringstatechange", () => {
      if (pc.iceGatheringState === "complete") {
        clearTimeout(t);
        done();
      }
    });
  });
}
