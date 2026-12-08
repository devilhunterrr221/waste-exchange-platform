import { useCallback, useState } from 'react';

const getIn = (obj, path) => path.split('.').reduce((acc, key) => acc?.[key], obj);

const setIn = (obj, path, value) => {
  const [head, ...rest] = path.split('.');
  return { ...obj, [head]: rest.length ? setIn(obj[head] ?? {}, rest.join('.'), value) : value };
};

/** Small form state helper: dotted field names (e.g. "pickup.city") and server-side field errors. */
export function useForm(initialValues) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});

  const setValue = useCallback((name, value) => {
    setValues((v) => setIn(v, name, value));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
  }, []);

  const bind = (name) => ({
    id: name,
    name,
    value: getIn(values, name) ?? '',
    onChange: (e) => setValue(name, e.target.value),
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  });

  /** Puts API field errors next to their inputs; returns true when any were present. */
  const applyApiError = (err) => {
    const fields = err?.fields ?? {};
    setErrors(fields);
    return Object.keys(fields).length > 0;
  };

  return { values, setValues, setValue, errors, bind, applyApiError, error: (name) => errors[name] };
}
