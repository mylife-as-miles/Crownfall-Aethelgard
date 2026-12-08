# The reference film's game

The Knight's Harrow (`shared/play/tutorial/knights.ts`) is the game of the short the creator supplied as its reference
(a vertical chess clip, 36 s, a 2D board filling the frame's width). The clip itself is not kept in the repository: it
is someone else's film. Only the moves were taken from it, read off its own board:

1. `tools/read-boards.py`: the clip at 15 frames a second, the board cropped (1080 x 1074 at y 424) and halved; each
   square read as empty or as a piece of a colour and kind, by matching its silhouette (the pixels that differ from the
   square's own background) against the 32 pieces of the opening position. A square the watermark crosses reads `?`.
2. `tools/track-game.mjs`: the most likely legal game through every frame (at most one move a frame, 150 candidate
   games kept, each scored by how many squares disagree with the frame).
3. `tools/fit-game.mjs`: the game played against the frames again. It disagrees with them by 0.20 squares a frame on
   average (the frames caught mid-animation), with no stretch that disagrees, and ends on the clip's last position.

The game (`game.json`, 108 moves): 1. Nc3 e5 2. Ne4 d5 3. Nc5 c6 4. Nxb7 ... The Knight from b1 takes all fifteen of
the other side's pieces by 35. Nxa7, forking King and Rook (14. Ng6+) and King and Queen (26. Nb7+) on the way; the
eight Pawns are crowned Knights; White gives its Queen, both Bishops and both Rooks to the lone King (74. to 86.); and
108. Ndc6 leaves the King with ten Knights round him, not in check and with nowhere to go: **stalemate**, a draw.

In Crownfall the sides are Solforiz (White) and Korvenia (Black), and the game is the most brutal Gambit on record: a
working proposal awaiting the creator.
