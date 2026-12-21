import * as asn1js from "asn1js";
import { pemToDer } from "./buffer-utils";
import { MLKEM_OID_MAP } from "./constants";

const ML_KEM_OIDS = new Set(Object.values(MLKEM_OID_MAP));

/** Algorithm OID of an unencrypted PKCS#8 PEM private key, or undefined when it cannot be read. */
export function pkcs8AlgorithmOid(pem: string): string | undefined {
  try {
    const parsed = asn1js.fromBER(pemToDer(pem));
    if (parsed.offset === -1 || !(parsed.result instanceof asn1js.Sequence)) return undefined;
    const algorithm = parsed.result.valueBlock.value[1];
    if (!(algorithm instanceof asn1js.Sequence)) return undefined;
    const oid = algorithm.valueBlock.value[0];
    return oid instanceof asn1js.ObjectIdentifier ? oid.getValue() : undefined;
  } catch {
    return undefined;
  }
}

/** Whether the PEM is an unencrypted PKCS#8 ML-KEM private key, which cannot sign. */
export function isMlKemPrivateKeyPem(pem: string): boolean {
  const oid = pkcs8AlgorithmOid(pem);
  return oid !== undefined && ML_KEM_OIDS.has(oid);
}
