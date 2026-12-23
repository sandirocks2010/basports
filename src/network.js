export function network(receive, lost, toast) {
  let socket, timer;
  const api = {
    offset: 0,
    ping: 0,
    send(msg) {
      if (socket?.readyState === 1) socket.send(JSON.stringify(msg));
    },
    close() {
      clearInterval(timer);
      let s = socket;
      socket = null;
      s?.close();
    },
    connect(init) {
      api.close();
      api.offset = 0;
      let joined = false,
        s = (socket = new WebSocket(
          (location.protocol === "https:" ? "wss" : "ws") +
            "://" +
            location.host +
            "/live",
        ));
      s.onopen = () => {
        if (s !== socket) return;
        api.send(init);
        const sync = () => api.send({ k: "clock", time: Date.now() });
        sync();
        timer = setInterval(sync, 2500);
      };
      s.onmessage = (e) => {
        if (s !== socket) return;
        const m = JSON.parse(e.data);
        if (m.error) {
          toast(m.error);
          if (!joined) api.close();
          return;
        }
        if (m.echo) {
          api.ping = Date.now() - m.echo;
          api.offset = m.now + api.ping / 2 - Date.now();
          return;
        }
        if (!joined) api.offset = m.now - Date.now();
        joined = true;
        receive(m);
      };
      s.onclose = () => {
        if (s === socket) {
          api.close();
          if (joined) lost();
          else
            toast(
              "Room server unavailable. Check that the Node host is running.",
            );
        }
      };
    },
  };
  return api;
}
