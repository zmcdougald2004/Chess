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
        if (end.getPiece().isWhite() == this.isWhite()){
            return false;
        }

        int x = Math.abs(start.getX() - end.getX());
        int y = Math.abs(start.getY() - end.getY());
        isPromtion(Board board, x, y);
        // Figure out how to use math for movement
        return
    }
    /*
        Checks if the pawns move results in a promotion
     */
    public boolean isPromtion(Board board, int x, int y) {

    }
}