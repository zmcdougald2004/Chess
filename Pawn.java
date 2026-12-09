/*
    Class for Pawn piece with its contructor and canMove And isPromotion
 */
public class Pawn extends Piece {
    /*
        Contructor class for piece
     */
    public Pawn(boolean white){
        super(white);
    }

    /*
    Checks to see if move is vaild
     */
    @Override
    public boolean canMove(Board board, Spot start, Spot end){
        int direction = isWhite() ? 1 : -1;
        int forward = (end.getX() - start.getX()) * direction;
        int sideways = Math.abs(end.getY() - start.getY());
        Piece target = end.getPiece();

        if (target != null) {
            return target.isWhite() != isWhite() && forward == 1 && sideways == 1;
        }

        int startingRank = isWhite() ? 1 : 6;
        return sideways == 0 && (forward == 1 || (forward == 2
                && start.getX() == startingRank
                && board.getBox(start.getX() + direction, start.getY()).getPiece() == null));
    }
    /*
        Checks if the pawns move results in a promotion
     */
    public boolean isPromtion(Board board, int x, int y) {
        return x == (isWhite() ? 7 : 0) && y >= 0 && y < 8;
    }
}
