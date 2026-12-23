// Only used by the extended integration test. Fast-forward idle phases in the child process.
let delta = 0;
const real = Date.now.bind(Date);
Date.now = () => real() + delta;
process.on("message", (ms) => {
  delta += ms;
});
