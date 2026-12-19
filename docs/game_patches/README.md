# Built-in game patches

These patches ship with XenNative for defects in a title's own code that the
emulator cannot reasonably fix — a timing race the console almost never
exposes, for example. Each file uses the standard Xenia patch format
(`<title id> - <title name>.patch.toml`), keyed to the executable's module
hash, with one or more `[[patch]]` entries controlled by `is_enabled`.

## How they load

The loader lives in `src/xenia/patcher/patch_db.cc`:

- The build copies this folder beside the binary as `game_patches/`; the app
  bundle carries it at `Contents/Resources/game_patches/`.
- Built-in patches load before the storage root's `patches/` folder. A user
  file with the same file name replaces the built-in one, so a user can turn a
  shipped patch off (`is_enabled = false`) or customise it.
- `--apply_patches=false` disables all patches.

## Adding or editing a patch

- If the root cause is in the emulator, prefer an emulator fix or a per-title
  config ([`docs/game_configs`](../game_configs/)). A patch here is for a
  defect in the game's own code.
- Start the file with a comment describing what fails, the guest addresses
  involved, why the patch is correct, and how often the failure happened
  before and after.
- Enable a patch by default only once cold-boot runs show the failure is gone.

## Shipped patches

| Title | Patch | Why |
|---|---|---|
| NBA Ballers: Chosen One (4D5707DA) | Fix lost I/O wakeup | Hang on LOADING (~30% of boots): the I/O worker clears its ready flag without rechecking the queue. 2026-11-01. |
| Blitz: The League (4D5707D4) | Fix mutex owner race | No frame is ever presented (most boots): the mutex unlock clears the owner only after RtlLeaveCriticalSection, so a thread that acquires the lock in between never releases it. 2026-11-22. |
| Samurai Shodown II (584108D0) | Fix music cue null race | Crash at the blue story screen after character select (1 boot in 2 to 4): the per-frame music-cue update reloads the cue pointer after XACT3DApply without a null check, and XACT clears that pointer when it destroys a stopped cue. 2026-11-22. |
| Samurai Shodown II (584108D0) | Serialise music cue use with XACT's engine lock | Hang at the same screen (1 boot in 6 with the null fix): the cue is destroyed between the update reading the pointer and XACT locking. Runs the update (8217CAF0) and music player (8217CCC0) under the engine's critical section through a code-cave wrapper. 2026-11-22. |
| Command & Conquer 3: Tiberium Wars (4541080E) | Fix stream open race | Crash ~5–10 s into Boot Camp (most boots): the first streamed file's init treats an asynchronous open that already completed as a failure, and cleanup destroys the delete-on-close stream twice, corrupting the heap. 2026-11-23. |
| Fable III (4D5308D6) | Finish a camera released before its timer | Black-screen hang loading after the Prince/Princess choice (9 of 11 boots on the M5 Max): the camera update destroys a released camera's world but keeps the camera alive until its timed release, and the next frame renders it with the destroyed world and deadlocks the 3D Engine thread. It needs the load to finish before that timer, which a console reading the disc presumably never does. 2026-11-28. |
| Darksiders II (54510896) | Keep the adaptive 30 fps vsync after loading screens | Gameplay runs uncapped (never vsynced) on some boots instead of the game's adaptive 30 fps: GetVSyncMode reads the adaptive mode back as "off" immediately after a frame over 35 ms, and a loading screen restores that value. 2026-11-23. |
| Captain America: Super Soldier (53450858) | Fix read completion order | Crash or no picture early in boot (about 1 boot in 4 on the M4 mini): the game's I/O worker stores a read's status before its byte count, and the main thread polling GetOverlappedResult can read the count as 0 and re-read the wrong part of DIR.BIN. Stores the count first; the game config orders the poll's loads. 2026-11-29. |
| Thrillville: Off the Rails (4C4107D6) | Fix stream request start race | No picture ever (most boots): the stream I/O worker and the main thread both start the same queued stream request, and the loser hits the game's assert (DbgBreakPoint), ending the process. The worker now leaves request starts to the main thread, as the game already does while the main thread waits on a stream. 2026-11-29. |
| Halo: Reach (4D53085B) | Fix campaign start black screen (transition effect livelock) | Black screen at 13 draws/frame after SELECT DIFFICULTY → Normal (14 of 15 boots on the M5 Max; 12 of 14 on the M1 Max with --time_scalar=0.5): the lobby start gate stops the screen-transition effect but reports it active for one more frame, and the loading-screen controller restarts it in between, every frame. 2026-11-29. |
| Hannah Montana: The Movie (425607E9) | Fix render frame index race | Render-thread crash at 821BA5B4 or a command-processor hang on garbage (`INDIRECT RINGBUFFER: Failed`), ~1 boot in 14: the render thread releases the frame mutex before storing the new frame index, so the main thread can record into the command buffer being run. 2026-11-29. |
| FIFA 07 (454107EF) | Keep DDS texture jobs bound to their shared texture | Process exits while loading a Kick-Off match (~half of loads): shared character environment maps are recreated for each texture job that binds after the previous job ran (up to 58 copies of 1.1 MB), and the guest runs out of physical memory. Jobs stay bound until they unload, so the maps are created once. 2026-11-29. |
| Battlefield 3 (45410950) | Fix job queue pop writing a job it did not claim | Freeze on the last frame at a checkpoint reload (guest crash, lr 83A86930; 7 of 8 runs at 2x on the M1 Max): the job queue pop copies the slot's mask byte into the job before the compare-and-swap that claims it, so a worker losing the race writes a foreign mask into a live job; a job meant for JobManager5 then runs on another worker without its scratch allocator. The store now happens only after a successful claim. 2026-11-29. |
| Kung Fu Panda demo (4156881B, Family Games demo disc) | Fix render job wait | Crash in the demo intro (1 of 7 runs on the M4 mini): the frame builder waits for the previous render job by reading the job group's running count and then its queued count; a worker taking the job between the two loads makes both read 0, the builder re-initialises the arena the job is drawing and the job calls a null pointer. Reads queued first; the game config orders the wait's loads. 2026-11-30. |
| Battlefield 3 (45410950) | Fix freeze when a command buffer is reused in consecutive frames | Freeze at a loading screen or right after a checkpoint reload with `WAIT_REG_MEM stuck` on 1F9BA0xx: D3D's command buffer Begin (82FD6618) clears the buffer's run/ended flags before waiting for its previous use, so when two consecutive frames use the same buffer and the second Begin overtakes the first frame's record job, End skips the token release and the GPU waits forever. The flags are now cleared after the wait. 2026-11-29. |
| Marvel vs. Capcom 2 (58410976) | Fix boot hang when the loader queue shuts down | Boot hang on the first screen (~50% of cold boots on Apple Silicon): `QueueShutdown` (823A70D8) closes the loader queue semaphore before joining the loader thread, and `SemWait` (82309638) loops forever when `WaitForSingleObject` returns `WAIT_FAILED` (-1) on the closed handle. Replaces the `beq` retry at 8230965C with `nop` so `Dequeue` sees `q->closed == 1` and exits. 2026-12-09. |
| Need for Speed: The Run (4541094A) | Fix `WAIT_REG_MEM` hangs in the opening race and Sam Harper loading screen | Freeze during the opening race or the loading screen after it: three Frostbite 2 defects — a reused D3D command buffer clears its flags before waiting on the previous fence, JobManager queue pop stores the slot mask before the compare-and-swap claims it, and async light jobs can drop command-list End tokens across scene transitions. Moves the flag clear after the fence wait, stores the mask only after the claim, and selects the title's built-in inline non-async light path. Contributed by StannyGr. 2026-12-18. |
| Tiger Woods PGA TOUR 12 (4541094D) | Pace the audio wait loops at the end of a hole | Crash between holes (`Code fetch fault`, lr 828153E0; #38): the 250 ms end-of-hole audio stream wait loops (`83009140`, `83009288`) spin at ~6 us/pass on Apple Silicon without sleeping, queueing `0x4C0` bytes/pass into an unchecked 256 KB command queue drained once per 5.33 ms audio frame and overflowing into the effect chain manager. Redirects `830091FC`/`83009344` through a stub at `830A3AC0` that calls `SleepEx(1, 0)` on each pass (contributed by ravenDS). 2026-12-09. |
