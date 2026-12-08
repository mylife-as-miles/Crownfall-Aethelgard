// Explicit original synthetic-HDR diagnostic, not an application input test.
// Root configures the private calibration HDR before starting the SDK runtime.
export default async ({ frame, page }) => {
  const app = frame ?? page.mainFrame();
  return app.evaluate(async () => {
    const { runEaldholtSdkHdrProbeCalibration } = await import('/src/legacy/aethelgard/pond-probe-calibration.ts');
    return runEaldholtSdkHdrProbeCalibration();
  });
};
