/*
    Class for Queen piece with its contructor and canMove
 */
public class Queen extends Piece {
    /*
        Contructor class for piece
     */
    public Queen(boolean white){
        super(white);
    }

    /*
    Checks to see if move is vaild
     */
    @Override
    public boolean canMove(Board board, Spot start, Spot end){
        if (end.getPiece().isWhite() == this.isWhite()){
            return false;
        }

        int x = Math.abs(start.getX() - end.getX());
        int y = Math.abs(start.getY() - end.getY());
        // Figure out how to use math for movement
        return
    }
}