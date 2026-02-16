/*
    A spot class that represents a space on the 8x8 board and if there is a piece on that spot
 */
public class Spot {
    private Piece piece;
    private int x;
    private int y;

    /*
        Default constructor for a spot on the board
        x = x, y = y
        sets piece to this piece
     */
    public Spot(int x, int y, Piece piece)
    {
        this.setPiece(piece);
        this.setX(x);
        this.setY(y);
    }

    /*
    getter function for the piece
     */
    public Piece getPiece()
    {
        return this.piece;
    }

    /*
    Setter funtion for the piece
     */
    public void setPiece(Piece p)
    {
        this.piece = p;
    }

    /*
    Getter function for the x position
     */
    public int getX()
    {
        return this.x;
    }
    /*
    Setter function for the x posisiton
     */
    public void setX(int x)
    {
        this.x = x;
    }

    /*
     Getter function for the y position
     */
    public int getY()
    {
        return this.y;
    }

    /*
    Setter function for the y posisiton
     */
    public void setY(int y)
    {
        this.y = y;
    }
}