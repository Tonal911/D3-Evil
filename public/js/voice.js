// Proximity voice chat: WebRTC peer mesh, signalled through the game socket.
// Each remote stream goes through a GainNode whose volume follows in-game distance.
import { audioCtx } from './audio.js';

export class Voice {
  constructor(sendSignal) {
    this.send = sendSignal; this.peers = new Map(); this.stream = null; this.enabled = false; this.myCid = null;
    this.ice = [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }];
    fetch('/api/turn').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.iceServers) this.ice = this.ice.concat(j.iceServers); }).catch(() => {});
  }
  async enable() {
    if (this.stream) { this.setMuted(false); return true; }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) { console.warn('mic denied', e); return false; }
    this.enabled = true;
    for (const p of this.peers.values()) for (const t of this.stream.getTracks()) p.pc.addTrack(t, this.stream);
    for (const p of this.peers.values()) this.renegotiate(p);
    return true;
  }
  setMuted(m) { if (this.stream) for (const t of this.stream.getAudioTracks()) t.enabled = !m; this.enabled = !m; }

  // keep a connection to every other human client (lower cid offers)
  syncPeers(cids) {
    for (const cid of cids) if (cid !== this.myCid && !this.peers.has(cid)) this.connect(cid, this.myCid < cid);
    for (const cid of [...this.peers.keys()]) if (!cids.includes(cid)) this.drop(cid);
  }
  connect(cid, initiator) {
    const pc = new RTCPeerConnection({ iceServers: this.ice });
    const p = { cid, pc, gain: null, audio: null, makingOffer: false, polite: !initiator };
    this.peers.set(cid, p);
    if (this.stream) for (const t of this.stream.getTracks()) pc.addTrack(t, this.stream);
    else pc.addTransceiver('audio', { direction: 'recvonly' });
    pc.onicecandidate = (e) => { if (e.candidate) this.send(cid, { ice: e.candidate }); };
    pc.onnegotiationneeded = () => this.renegotiate(p);
    pc.ontrack = (e) => {
      const ac = audioCtx(); const stream = e.streams[0] || new MediaStream([e.track]);
      // Chrome needs the stream attached to a (muted) element for WebAudio to pull data
      const a = new Audio(); a.srcObject = stream; a.muted = true; a.play().catch(() => {}); p.audio = a;
      if (ac) { const src = ac.createMediaStreamSource(stream); const g = ac.createGain(); g.gain.value = 0; src.connect(g); g.connect(ac.destination); p.gain = g; }
      else { a.muted = false; }
    };
    if (initiator) this.renegotiate(p);
  }
  async renegotiate(p) {
    try { p.makingOffer = true; await p.pc.setLocalDescription(); this.send(p.cid, { sdp: p.pc.localDescription }); }
    catch (e) { console.warn(e); } finally { p.makingOffer = false; }
  }
  async onSignal(from, data) {
    let p = this.peers.get(from);
    if (!p) { this.connect(from, false); p = this.peers.get(from); }
    const pc = p.pc;
    try {
      if (data.sdp) {
        const collision = data.sdp.type === 'offer' && (p.makingOffer || pc.signalingState !== 'stable');
        if (collision && !p.polite) return;
        await pc.setRemoteDescription(data.sdp);
        if (data.sdp.type === 'offer') { await pc.setLocalDescription(); this.send(from, { sdp: pc.localDescription }); }
      } else if (data.ice) { try { await pc.addIceCandidate(data.ice); } catch { } }
    } catch (e) { console.warn('signal', e); }
  }
  drop(cid) { const p = this.peers.get(cid); if (!p) return; try { p.pc.close(); } catch { } if (p.gain) p.gain.disconnect(); this.peers.delete(cid); }
  // volume[cid] = 0..1
  setVolumes(vol) { for (const [cid, p] of this.peers) if (p.gain) p.gain.gain.setTargetAtTime(vol[cid] || 0, audioCtx().currentTime, 0.1); }
}
