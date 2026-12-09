/*
    King piece class
 */
public class King extends Piece {
    //Varible for castling, once a king has castled set to true
    private boolean castlingDone = false;

    /*
    Contructor for the king piece,
    What is super??
     */
    public King(boolean white)
    {
        super(white);
    }

    /*
    Checks if castling is false or true, returns true if castled false OW
     */
    public boolean isCastlingDone()
    {
        return this.castlingDone;
    }

    /*
    Sets castlingDone to true once the king has castled
     */
    public void setCastlingDone(boolean castlingDone)
    {
        this.castlingDone = castlingDone;
    }

    /*
    Check if this is a vaild move for the king
    Checks if king wants to move to a place another piece of the same color is there
    Checks if king puts itself in a check
    Doesn't immeditaly returns false if its not a legal move but sends to isVaildCastling
     */
    @Override
    public boolean canMove(Board board, Spot start, Spot end)
    {
        // we can't move the piece to a Spot that
        // has a piece of the same color
        if (end.getPiece() != null && end.getPiece().isWhite() == this.isWhite()) {
            return false;
        }

        int x = Math.abs(start.getX() - end.getX());
        int y = Math.abs(start.getY() - end.getY());
        if (x + y == 1) {
            //TO DO
            // check if this move will not result in the king
            // being attacked if so return true
            return true;
        }

        return this.isValidCastling(board, start, end);
    }

    /*
        Checks in castling is valid based on board posistion, start spot, and end spot
     */
    private boolean isValidCastling(Board board,
                                    Spot start, Spot end)
    {

        // Castling requires rook and attack checks.
        return false;
    }

    /*
        Checls start and end posistion and other stuff that i dont know yet
     */
    public boolean isCastlingMove(Spot start, Spot end)
    {
        int homeRank = isWhite() ? 0 : 7;
        return !isCastlingDone() && start.getX() == homeRank && end.getX() == homeRank
                && start.getY() == 4 && Math.abs(start.getY() - end.getY()) == 2;
    }
}
