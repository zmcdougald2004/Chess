/*
    Dependency-free regression test for the starting board (Java 21).
    Run from the repo root:
        javac Board.java Spot.java Piece.java Rook.java Knight.java Bishop.java Queen.java King.java Pawn.java Move.java Player.java Game.java BoardStartingPositionTest.java
        java BoardStartingPositionTest
 */
public class BoardStartingPositionTest {
    private static final Class<?>[] BACK_RANK = {
        Rook.class, Knight.class, Bishop.class, Queen.class,
        King.class, Bishop.class, Knight.class, Rook.class
    };

    private static int failures = 0;

    private static void check(boolean ok, String message) {
        if (!ok) {
            failures++;
            System.err.println("FAIL: " + message);
        }
    }

    private static void verify(Board board, String label) throws Exception {
        for (int x = 0; x < 8; x++) {
            for (int y = 0; y < 8; y++) {
                Piece p = board.getBox(x, y).getPiece();
                String where = label + " [" + x + "][" + y + "]";
                Class<?> expectedType = null;
                boolean expectedWhite = false;
                if (x == 0) { expectedType = BACK_RANK[y]; expectedWhite = true; }
                else if (x == 1) { expectedType = Pawn.class; expectedWhite = true; }
                else if (x == 6) { expectedType = Pawn.class; }
                else if (x == 7) { expectedType = BACK_RANK[y]; }

                if (expectedType == null) {
                    check(p == null, where + " should be empty");
                } else if (p == null) {
                    check(false, where + " should hold " + expectedType.getSimpleName());
                } else {
                    check(p.getClass() == expectedType,
                        where + " expected " + expectedType.getSimpleName() + " but was " + p.getClass().getSimpleName());
                    check(p.isWhite() == expectedWhite,
                        where + " expected " + (expectedWhite ? "white" : "black"));
                }
            }
        }
    }

    public static void main(String[] args) throws Exception {
        Board board = new Board();
        verify(board, "after construction");
        board.getBox(1, 0).setPiece(null);
        board.getBox(3, 3).setPiece(new Queen(true));
        board.resetBoard();
        verify(board, "after resetBoard");

        if (failures > 0) {
            System.err.println(failures + " failure(s)");
            System.exit(1);
        }
        System.out.println("All starting-position checks passed");
    }
}
