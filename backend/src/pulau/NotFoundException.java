package pulau;

/** Thrown when a transaction, goal, subscription or budget id does not exist. */
public class NotFoundException extends PulauException {
    public NotFoundException(String what, String id) { super(what + " not found: " + id); }
    @Override public int httpStatus() { return 404; }
}
