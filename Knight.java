/*
    Class for the knight piece with its contructor and canMove
 */
public class Knight extends Piece {
    /*
        Contructor class for piece
     */
    public Knight(boolean white)
    {
        super(white);
    }

    /*
    Checks to see if move is vaild
     */
    @Override
    public boolean canMove(Board board, Spot start,
                           Spot end)
    {
        // we can't move the piece to a spot that has
        // a piece of the same colour
        if (end.getPiece() != null && end.getPiece().isWhite() == this.isWhite()) {
            return false;
        }

        int x = Math.abs(start.getX() - end.getX());
        int y = Math.abs(start.getY() - end.getY());
        return x * y == 2;
    }
}
