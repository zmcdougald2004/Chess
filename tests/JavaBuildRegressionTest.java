public class JavaBuildRegressionTest {
    public static void main(String[] args) {
        Board board = new Board();
        Pawn pawn = (Pawn) board.getBox(1, 4).getPiece();
        Spot pawnStart = board.getBox(1, 4);
        Spot pawnEnd = board.getBox(3, 4);
        check(pawn.canMove(board, pawnStart, pawnEnd), "A pawn can advance two squares from its starting rank");
        board.getBox(2, 4).setPiece(new Pawn(false));
        check(!pawn.canMove(board, pawnStart, pawnEnd), "A pawn cannot jump an occupied square");

        Spot start = board.getBox(3, 3);
        Spot end = board.getBox(5, 5);
        Bishop bishop = new Bishop(true);
        check(bishop.canMove(board, start, end), "A bishop can move along an empty diagonal");
        board.getBox(4, 4).setPiece(new Pawn(false));
        check(!bishop.canMove(board, start, end), "A bishop cannot jump an occupied square");
        check(new Rook(true).canMove(board, start, board.getBox(3, 5)), "A rook can move along an empty rank");
        check(!new Rook(true).canMove(board, start, end), "A rook cannot move diagonally");
        check(new Queen(true).canMove(board, start, board.getBox(5, 1)), "A queen can move along an empty diagonal");
        check(!new Queen(true).canMove(board, start, end), "A queen cannot jump an occupied square");

        Player human = new HumanPlayer(true);
        Player computer = new ComputerPlayer(false);
        check(human.isHumanPlayer() && !computer.isHumanPlayer(), "Both player types are available");
        Move move = new Move(human, start, end);
        check(move.getStart() == start && move.getEnd() == end, "A move exposes its starting and ending squares");
        Game game = new Game();
        check(!game.isEnd(), "A new game is active");
        game.setStatus(GameStatus.WHITE_WIN);
        check(game.isEnd(), "A game ends when its status records a winner");
    }

    private static void check(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }
}
