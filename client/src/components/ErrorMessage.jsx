export default function ErrorMessage({ error, onClose }) {
  if (!error) return null;

  return (
    <div className="error">
      <p>
        {error.message}{' '}
        {onClose && (
          <button type="button" onClick={onClose}>
            x
          </button>
        )}
      </p>
      {error.details?.length > 0 && (
        <ul>
          {error.details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
    </div>
  );
}