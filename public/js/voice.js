// Proximity voice chat: WebRTC peer mesh, signalled through the game socket.
// One audio transceiver per peer; the mic track is swapped in with replaceTrack (no renegotiation),
// and every remote stream goes through a GainNode whose volume follows in-game distance.
import { audioCtx } from './audio.js';

export class Voice {
  constructor(sendSignal) {
    this.send = sendSignal; this.peers = new Map(); this.stream = null; this.enabled = false; this.myCid = null;
    this.ice = [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }];
    fetch('/api/turn').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.iceServers) this.ice = this.ice.concat(j.iceServers); }).catch(() => {});
  }
  track() { return this.stream ? this.stream.getAudioTracks()[0] : null; }
  async enable() {
    if (!this.stream) {
      try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
      catch (e) { console.warn('mic denied', e); return false; }
      for (const p of this.peers.values()) this.attachMic(p);
    }
    this.setMuted(false);
    return true;
  }
  setMuted(m) { if (this.stream) for (const t of this.stream.getAudioTracks()) t.enabled = !m; this.enabled = !m; }
  attachMic(p) {
    const t = this.track(); if (!t || !p.tx) return;
    p.tx.sender.replaceTrack(t).catch(() => {});
    if (p.tx.direction !== 'sendrecv') p.tx.direction = 'sendrecv'; // triggers a renegotiation if needed
  }

  // keep a connection to every other human client (lower cid starts)
  syncPeers(cids) {
    if (!this.myCid) return;
    for (const cid of cids) if (cid !== this.myCid && !this.peers.has(cid) && this.myCid < cid) this.connect(cid, true);
    for (const cid of [...this.peers.keys()]) if (!cids.includes(cid)) this.drop(cid);
  }
  connect(cid, initiator) {
    const pc = new RTCPeerConnection({ iceServers: this.ice });
    const p = { cid, pc, tx: null, gain: null, audio: null, makingOffer: false, polite: !initiator };
    this.peers.set(cid, p);
    pc.onicecandidate = (e) => { if (e.candidate) this.send(cid, { ice: e.candidate }); };
    pc.onnegotiationneeded = async () => {
      try { p.makingOffer = true; await pc.setLocalDescription(); this.send(cid, { sdp: pc.localDescription }); }
      catch (e) { console.warn('offer', e); } finally { p.makingOffer = false; }
    };
    pc.ontrack = (e) => {
      if (!p.tx) { p.tx = e.transceiver; this.attachMic(p); }
      this.play(p, e.streams[0] || new MediaStream([e.track]));
    };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') pc.restartIce && pc.restartIce(); };
    if (initiator) { p.tx = pc.addTransceiver('audio', { direction: 'sendrecv' }); this.attachMic(p); }
    return p;
  }
  play(p, stream) {
    if (p.audio) return;
    const ac = audioCtx();
    // Chrome only feeds WebAudio from remote streams that are also attached to a media element
    const a = new Audio(); a.srcObject = stream; a.muted = !!ac; a.play().catch(() => {}); p.audio = a;
    if (ac) { const src = ac.createMediaStreamSource(stream); const g = ac.createGain(); g.gain.value = 0; src.connect(g); g.connect(ac.destination); p.gain = g; }
  }
  async onSignal(from, data) {
    let p = this.peers.get(from) || this.connect(from, false);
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
  drop(cid) { const p = this.peers.get(cid); if (!p) return; try { p.pc.close(); } catch { } if (p.gain) p.gain.disconnect(); if (p.audio) p.audio.srcObject = null; this.peers.delete(cid); }
  // vol[cid] = 0..1
  setVolumes(vol) {
    const ac = audioCtx();
    for (const [cid, p] of this.peers) {
      const v = vol[cid] || 0;
      if (p.gain && ac) p.gain.gain.setTargetAtTime(v, ac.currentTime, 0.1);
      else if (p.audio) p.audio.volume = v;
    }
  }
}
