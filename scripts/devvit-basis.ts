import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const originalGlueSha256 = '8478b5b6d6b74e7d3082b89f6417321d8d1dc0307f2b30d4484bb11b441696a1';

// Three r186's Basis Universal WASM can run under Reddit's CSP. Its generated
// JavaScript bindings construct functions from strings. Use ordinary closures
// for the same argument and return conversions, leaving the WASM and textures intact.
const invokeBinding = `function craftInvokerFunction(name, types, classType, invoke, target) {
  if (types.length < 2) throwBindingError("Missing Embind return or receiver type");
  const [resultType, receiverType, ...parameterTypes] = types;
  const hasReceiver = receiverType !== null && classType !== null;
  const wireTypes = hasReceiver ? [receiverType, ...parameterTypes] : parameterTypes;
  const useStack = usesDestructorStack(types);
  return createNamedFunction(name, function (...args) {
    if (args.length !== parameterTypes.length) {
      throwBindingError(name + " called with " + args.length + " arguments, expected " + parameterTypes.length);
    }
    const destructors = useStack ? [] : null;
    const values = hasReceiver ? [this, ...args] : args;
    const wired = wireTypes.map((type, index) => type.toWireType(destructors, values[index]));
    const result = invoke(target, ...wired);
    if (destructors) runDestructors(destructors);
    else wireTypes.forEach((type, index) => type.destructorFunction?.(wired[index]));
    if (resultType.name !== "void") return resultType.fromWireType(result);
  });
}`;

const invokeMethod = `var __emval_get_method_caller = (count, rawTypes, kind) => {
  const [resultType, ...types] = emval_lookupTypes(count, rawTypes);
  return emval_addMethodCaller((receiver, method, destructorsRef, pointer) => {
    let offset = pointer;
    const args = types.map((type) => {
      const value = type.readValueFromPointer(offset);
      offset += type.argPackAdvance;
      return value;
    });
    const result = kind === 1 ? Reflect.construct(method, args) : method.apply(kind === 0 ? receiver : undefined, args);
    if (!resultType.isVoid) return emval_returnValue(resultType, destructorsRef, result);
  });
};`;

export async function adaptDevvitBasis(outDir: string): Promise<void> {
  const bundled = (await readdir(join(outDir, 'assets')))
    .filter((file) => /^basis_transcoder-.+\.js$/.test(file))
    .map((file) => join('assets', file));
  const paths = ['decoders/basis/basis_transcoder.js', 'gameport-look/basis/basis_transcoder.js', ...bundled];

  for (const path of paths) {
    const file = join(outDir, path);
    const glue = await readFile(file, 'utf8');
    if (createHash('sha256').update(glue).digest('hex') !== originalGlueSha256) {
      throw new Error(`Review the Devvit CSP adaptation for the new Basis JavaScript at ${path}.`);
    }
    const adapted = glue
      .replace(/function newFunc\([\s\S]*?(?=var __embind_register_class_constructor=)/u, invokeBinding)
      .replace(/var __emval_get_method_caller=[\s\S]*?(?=var __emval_get_module_property=)/u, invokeMethod)
      .replace(/var emval_get_global=[\s\S]*?(?=var __emval_get_global=)/u, 'var emval_get_global=()=>globalThis;');
    await writeFile(file, adapted);
  }
}
