# Round 14 — Level Select walkthrough

The production prelaunch menu exposes **Select Level** between Continue and the secondary Settings/Credits controls.

1. Open <https://mirpkered.github.io/arrow-adventure/> and choose **Select Level**.
2. Scroll the active Adventure catalog; each row gives the level number, title, visible grid size, and completed marker where applicable.
3. Choose any listed puzzle to start a normal, three-heart run using its frozen campaign geometry.
4. Restart keeps the selected test level. Open Pause and choose **Select Another Level** to return to the list, or choose **Return to Title**.
5. The test run is memory-only. Continue still resumes the last normal campaign save; refreshing ends the test run without changing that save.

This is a documented interaction path, not a browser or iPhone screenshot. The list is generated from the active catalog, so newly released Adventure levels appear automatically; experimental and unfinished prototypes are not catalog entries.

To remove this feature for public launch, set `VITE_ENABLE_PRELAUNCH_LEVEL_SELECT` to `'false'` in `.github/workflows/pages.yml` and redeploy. The disabled build is checked for removal of the selector and test-session path before every production release.
