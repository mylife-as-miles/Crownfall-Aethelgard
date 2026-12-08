/*
 * Crownfall reverb baker: Steam Audio (Apache-2.0) reflections from one listener to sources on the board, rendered
 * as binaural stereo impulse responses through the ambisonics decode (default HRTF), and as the omnidirectional W
 * channel for measurement. Offline only: nothing here ships with the game.
 *
 *   bake MESH|plane OUT listener_x listener_y listener_z target_x target_y target_z rays bounces seconds order
 *        src_x src_y src_z [src_x src_y src_z ...]
 *
 * MESH is export_geom.py's binary. "plane" is the calibration scene: an infinite rigid mirror floor at y = 0.
 * Writes OUT_s<i>.bin.f32 (stereo interleaved float32) and OUT_s<i>.w.f32 (mono float32), 48 kHz, with the impulse
 * fed at sample 0 after the effects have settled; prints the direct distance of each source.
 */
#include <phonon.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define RATE 48000
#define FRAME 1024
#define WARM 8

static void check(IPLerror e, const char *what) {
    if (e != IPL_STATUS_SUCCESS) { fprintf(stderr, "%s failed: %d\n", what, (int)e); exit(1); }
}

static void logger(IPLLogLevel level, const char *message) { (void)level; fprintf(stderr, "[phonon] %s", message); }

static IPLVector3 v3(float x, float y, float z) { IPLVector3 v = {x, y, z}; return v; }
static IPLVector3 sub(IPLVector3 a, IPLVector3 b) { return v3(a.x - b.x, a.y - b.y, a.z - b.z); }
static IPLVector3 cross(IPLVector3 a, IPLVector3 b) { return v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static IPLVector3 norm(IPLVector3 a) { float l = sqrtf(a.x * a.x + a.y * a.y + a.z * a.z); return v3(a.x / l, a.y / l, a.z / l); }

int main(int argc, char **argv) {
    if (argc < 16 || (argc - 13) % 3 != 0) { fprintf(stderr, "usage: see source\n"); return 2; }
    const char *meshPath = argv[1], *out = argv[2];
    IPLVector3 listener = v3(atof(argv[3]), atof(argv[4]), atof(argv[5]));
    IPLVector3 target = v3(atof(argv[6]), atof(argv[7]), atof(argv[8]));
    int rays = atoi(argv[9]), bounces = atoi(argv[10]);
    float seconds = atof(argv[11]);
    int order = atoi(argv[12]);
    int numSources = (argc - 13) / 3;
    int channels = (order + 1) * (order + 1);

    IPLContextSettings cs = {0};
    cs.version = STEAMAUDIO_VERSION;
    cs.logCallback = logger;
    cs.simdLevel = IPL_SIMDLEVEL_AVX2;
    IPLContext context = NULL;
    check(iplContextCreate(&cs, &context), "context");

    IPLSceneSettings ss = {0};
    ss.type = IPL_SCENETYPE_DEFAULT;
    IPLScene scene = NULL;
    check(iplSceneCreate(context, &ss, &scene), "scene");

    IPLStaticMeshSettings ms = {0};
    float *verts = NULL; int *tris = NULL, *mats = NULL; float *table = NULL;
    if (strcmp(meshPath, "plane") == 0) {
        static IPLVector3 pv[4]; static IPLTriangle pt[2]; static IPLint32 pm[2] = {0, 0};
        static IPLMaterial mirror = {{0.0f, 0.0f, 0.0f}, 0.0f, {0.0f, 0.0f, 0.0f}};
        pv[0] = v3(-5000, 0, -5000); pv[1] = v3(5000, 0, -5000); pv[2] = v3(5000, 0, 5000); pv[3] = v3(-5000, 0, 5000);
        pt[0].indices[0] = 0; pt[0].indices[1] = 2; pt[0].indices[2] = 1;
        pt[1].indices[0] = 0; pt[1].indices[1] = 3; pt[1].indices[2] = 2;
        ms.numVertices = 4; ms.numTriangles = 2; ms.numMaterials = 1;
        ms.vertices = pv; ms.triangles = pt; ms.materialIndices = pm; ms.materials = &mirror;
    } else {
        FILE *f = fopen(meshPath, "rb");
        if (!f) { perror(meshPath); return 1; }
        int head[3];
        if (fread(head, 4, 3, f) != 3) return 1;
        verts = malloc((size_t)head[0] * 12); tris = malloc((size_t)head[1] * 12); mats = malloc((size_t)head[1] * 4);
        table = malloc((size_t)head[2] * 28);
        if (fread(verts, 12, head[0], f) != (size_t)head[0] || fread(tris, 12, head[1], f) != (size_t)head[1] ||
            fread(mats, 4, head[1], f) != (size_t)head[1] || fread(table, 28, head[2], f) != (size_t)head[2]) { fprintf(stderr, "short mesh\n"); return 1; }
        fclose(f);
        ms.numVertices = head[0]; ms.numTriangles = head[1]; ms.numMaterials = head[2];
        ms.vertices = (IPLVector3 *)verts; ms.triangles = (IPLTriangle *)tris; ms.materialIndices = mats;
        ms.materials = (IPLMaterial *)table;
        fprintf(stderr, "mesh: %d vertices, %d triangles, %d materials\n", head[0], head[1], head[2]);
    }
    IPLStaticMesh mesh = NULL;
    check(iplStaticMeshCreate(scene, &ms, &mesh), "static mesh");
    iplStaticMeshAdd(mesh, scene);
    iplSceneCommit(scene);
    free(verts); free(tris); free(mats);

    IPLSimulationSettings sim = {0};
    sim.flags = IPL_SIMULATIONFLAGS_REFLECTIONS;
    sim.sceneType = IPL_SCENETYPE_DEFAULT;
    sim.reflectionType = IPL_REFLECTIONEFFECTTYPE_CONVOLUTION;
    sim.maxNumRays = rays;
    sim.numDiffuseSamples = 1024;
    sim.maxDuration = seconds;
    sim.maxOrder = order;
    sim.maxNumSources = numSources;
    sim.numThreads = 4;
    sim.rayBatchSize = 1;
    sim.samplingRate = RATE;
    sim.frameSize = FRAME;
    IPLSimulator simulator = NULL;
    check(iplSimulatorCreate(context, &sim, &simulator), "simulator");
    iplSimulatorSetScene(simulator, scene);
    iplSimulatorCommit(simulator);

    IPLVector3 ahead = norm(sub(target, listener));
    IPLVector3 right = norm(cross(ahead, v3(0, 1, 0)));
    IPLVector3 up = cross(right, ahead);
    IPLCoordinateSpace3 head = {right, up, ahead, listener};

    IPLSource *sources = calloc(numSources, sizeof(IPLSource));
    for (int s = 0; s < numSources; s++) {
        IPLSourceSettings srcs = {IPL_SIMULATIONFLAGS_REFLECTIONS};
        check(iplSourceCreate(simulator, &srcs, &sources[s]), "source");
        iplSourceAdd(sources[s], simulator);
        IPLSimulationInputs in = {0};
        in.flags = IPL_SIMULATIONFLAGS_REFLECTIONS;
        in.source.origin = v3(atof(argv[13 + s * 3]), atof(argv[14 + s * 3]), atof(argv[15 + s * 3]));
        in.source.ahead = v3(0, 0, 1); in.source.up = v3(0, 1, 0); in.source.right = v3(1, 0, 0);
        in.distanceAttenuationModel.type = IPL_DISTANCEATTENUATIONTYPE_DEFAULT;
        in.airAbsorptionModel.type = IPL_AIRABSORPTIONTYPE_DEFAULT;
        in.directivity.dipoleWeight = 0.0f;
        in.reverbScale[0] = in.reverbScale[1] = in.reverbScale[2] = 1.0f;
        iplSourceSetInputs(sources[s], IPL_SIMULATIONFLAGS_REFLECTIONS, &in);
        IPLVector3 d = sub(in.source.origin, listener);
        printf("source %d direct %.4f m\n", s, sqrtf(d.x * d.x + d.y * d.y + d.z * d.z));
    }
    iplSimulatorCommit(simulator);

    IPLSimulationSharedInputs shared = {0};
    shared.listener = head;
    shared.numRays = rays;
    shared.numBounces = bounces;
    shared.duration = seconds;
    shared.order = order;
    shared.irradianceMinDistance = 1.0f;
    iplSimulatorSetSharedInputs(simulator, IPL_SIMULATIONFLAGS_REFLECTIONS, &shared);
    fprintf(stderr, "tracing %d rays x %d bounces...\n", rays, bounces);
    iplSimulatorRunReflections(simulator);

    IPLAudioSettings audio = {RATE, FRAME};
    IPLHRTFSettings hs = {0};
    hs.type = IPL_HRTFTYPE_DEFAULT;
    hs.volume = 1.0f;
    IPLHRTF hrtf = NULL;
    check(iplHRTFCreate(context, &audio, &hs, &hrtf), "hrtf");

    int irSize = (int)(seconds * RATE);
    int frames = WARM + (irSize + FRAME - 1) / FRAME + 4;
    for (int s = 0; s < numSources; s++) {
        IPLReflectionEffectSettings rs = {IPL_REFLECTIONEFFECTTYPE_CONVOLUTION, irSize, channels};
        IPLReflectionEffect reflect = NULL;
        check(iplReflectionEffectCreate(context, &audio, &rs, &reflect), "reflection effect");
        IPLAmbisonicsDecodeEffectSettings ds = {0};
        ds.speakerLayout.type = IPL_SPEAKERLAYOUTTYPE_STEREO;
        ds.hrtf = hrtf;
        ds.maxOrder = order;
        IPLAmbisonicsDecodeEffect decode = NULL;
        check(iplAmbisonicsDecodeEffectCreate(context, &audio, &ds, &decode), "decode effect");

        IPLSimulationOutputs outs = {0};
        iplSourceGetOutputs(sources[s], IPL_SIMULATIONFLAGS_REFLECTIONS, &outs);
        IPLReflectionEffectParams rp = outs.reflections;
        rp.type = IPL_REFLECTIONEFFECTTYPE_CONVOLUTION;
        rp.numChannels = channels;
        rp.irSize = irSize;
        IPLAmbisonicsDecodeEffectParams dp = {order, hrtf, head, IPL_TRUE};

        IPLAudioBuffer mono, amb, bin;
        check(iplAudioBufferAllocate(context, 1, FRAME, &mono), "buffer");
        check(iplAudioBufferAllocate(context, channels, FRAME, &amb), "buffer");
        check(iplAudioBufferAllocate(context, 2, FRAME, &bin), "buffer");
        char path[1024];
        snprintf(path, sizeof path, "%s_s%d.bin.f32", out, s);
        FILE *fb = fopen(path, "wb");
        snprintf(path, sizeof path, "%s_s%d.w.f32", out, s);
        FILE *fw = fopen(path, "wb");
        float *inter = malloc(sizeof(float) * 2 * FRAME);
        for (int k = 0; k < frames; k++) {
            memset(mono.data[0], 0, sizeof(float) * FRAME);
            if (k == WARM) mono.data[0][0] = 1.0f;
            iplReflectionEffectApply(reflect, &rp, &mono, &amb, NULL);
            iplAmbisonicsDecodeEffectApply(decode, &dp, &amb, &bin);
            if (k < WARM) continue;
            iplAudioBufferInterleave(context, &bin, inter);
            fwrite(inter, sizeof(float), 2 * FRAME, fb);
            fwrite(amb.data[0], sizeof(float), FRAME, fw);
        }
        fclose(fb); fclose(fw); free(inter);
        iplAudioBufferFree(context, &mono); iplAudioBufferFree(context, &amb); iplAudioBufferFree(context, &bin);
        iplReflectionEffectRelease(&reflect);
        iplAmbisonicsDecodeEffectRelease(&decode);
    }
    printf("rate %d frame %d ir %d samples order %d\n", RATE, FRAME, irSize, order);
    return 0;
}
