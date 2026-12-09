/*
    Class for Bishop piece with its contructor and canMove
 */
public class Bishop extends Piece {
    /*
        Contructor class for piece
     */
    public Bishop(boolean white){
        super(white);
    }

    /*
    Checks to see if move is vaild
     */
    @Override
    public boolean canMove(Board board, Spot start, Spot end){
        if (end.getPiece() != null && end.getPiece().isWhite() == this.isWhite()){
            return false;
        }

        int x = Math.abs(start.getX() - end.getX());
        int y = Math.abs(start.getY() - end.getY());
        return x != 0 && x == y && isPathClear(board, start, end);
    }
}
