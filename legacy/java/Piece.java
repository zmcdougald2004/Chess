/*
    Abstact class for all of the pieces in the game (King, Queen, Knight, Bisop, Rook, Pawn)
    the basic building block
 */
public abstract class Piece {

    private boolean killed = false;
    private boolean white = false;

    /*
    Constructor for a white piece
     */
    public Piece(boolean white)
    {
        this.setWhite(white);
    }
    /*
    Returns true if piece has been set to white false OW
     */
    public boolean isWhite()
    {
        return this.white;
    }

    /*
    Sets a piece to being white
     */
    public void setWhite(boolean white)
    {
        this.white = white;
    }

    /*
    Returns true if piece has been taken false OW
     */
    public boolean isKilled()
    {
        return this.killed;
    }

    /*
    Sets a piece to being killed or taken
     */
    public void setKilled(boolean killed)
    {
        this.killed = killed;
    }

    /*
    Returns true if move is vaild based off start and end posistion within the board
    false OW
     */
    public abstract boolean canMove(Board board,
                                    Spot start, Spot end);
}