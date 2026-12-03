package pulau;

/** Thrown when a data text file cannot be read or written, or a line is corrupted. */
public class StorageException extends PulauException {
    public StorageException(String message) { super(message); }
    public StorageException(String message, Throwable cause) { super(message, cause); }
    @Override public int httpStatus() { return 500; }
}
